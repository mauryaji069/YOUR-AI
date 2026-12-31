import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  Info,
  Loader2,
  Maximize2,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import type {
  CustomFontInfo,
  FontCoverageReport,
  HandwrittenDocumentAttachment,
  HandwrittenNoteData,
  ImageQuotaStatus,
  Language,
} from '../../types';
import type { AccessPolicy } from '../../utils/accessPolicy';
import { getAuthHeaders } from '../../utils/apiAuth';
import { fingerprintDiagramSvg } from '../../utils/notesQuality';
import {
  buildCoverageWarningMessage,
  clearCustomFontCache,
  containsDevanagari,
  getFontExtension,
  loadAndRegisterCustomFont,
  MAX_FONT_SIZE_BYTES,
} from '../../utils/customFont';
import {
  downloadDataUrl,
  downloadPagesAsZip,
  PaperTheme,
  renderHandwrittenNotesToPng,
} from '../../utils/handwrittenCanvas';
import {
  formatQuotaLabel,
  getLimitReachedMessage,
  MAX_DAILY_HANDWRITTEN_REQUESTS,
} from '../../utils/usageLimiter';
import { getStudyAidDisclaimer } from '../../utils/i18n';
import type { StudentLevel, StudyMedium } from '../../utils/studyScope';
import { ToolkitLimitReachedBanner, ToolkitQuotaChip } from './ToolkitQuotaBanner';

interface HandwrittenNotesToolProps {
  language: Language;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  quota: ImageQuotaStatus | null;
  onQuotaUpdate: (quota: ImageQuotaStatus) => void;
  accessPolicy: AccessPolicy;
  initialTopic?: string;
  initialSubject?: string;
  initialDetailLevel?: 'short' | 'detailed';
  onSendToChat?: (text: string) => void;
}

interface RenderedPage {
  pageNumber: number;
  data: HandwrittenNoteData;
  pngUrl: string;
}

interface SavedHandwrittenDraft {
  topic: string;
  subject: string;
  detailLevel: 'short' | 'detailed';
  paperTheme: PaperTheme;
  noteMedium: StudyMedium;
  pageCount: number;
  outline: string[];
  pages: Array<{ pageNumber: number; data: HandwrittenNoteData }>;
  failedChunks: number[][];
  updatedAt: number;
}

const DRAFT_STORAGE_KEY = 'your_ai_handwritten_draft_v1';
const CHUNK_SIZE = 4;

function loadDraft(): SavedHandwrittenDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedHandwrittenDraft;
    if (!parsed || !Array.isArray(parsed.pages) || parsed.pages.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveDraft(draft: SavedHandwrittenDraft | null): void {
  try {
    if (!draft) {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    }
  } catch {
    // ignore storage quota errors
  }
}

function buildChunks(pageNumbers: number[], size: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < pageNumbers.length; i += size) {
    out.push(pageNumbers.slice(i, i + size));
  }
  return out;
}

const MAX_DOC_BYTES = 8 * 1024 * 1024;
const PAGE_PRESETS = [1, 2, 5, 10, 15, 20];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export function HandwrittenNotesTool({
  language,
  medium,
  studentLevel = 'Class 9–10',
  quota,
  onQuotaUpdate,
  accessPolicy,
  initialTopic = '',
  initialSubject = '',
  initialDetailLevel = 'short',
  onSendToChat,
}: HandwrittenNotesToolProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const [topic, setTopic] = useState(initialTopic);
  const [subject, setSubject] = useState(initialSubject);
  const [detailLevel, setDetailLevel] = useState<'short' | 'detailed'>(initialDetailLevel);
  const [paperTheme, setPaperTheme] = useState<PaperTheme>('classic');
  const [noteLang, setNoteLang] = useState<StudyMedium>(effectiveMedium);
  const [pageCount, setPageCount] = useState<number>(1);

  // Uploaded source document
  const [uploadedDoc, setUploadedDoc] = useState<HandwrittenDocumentAttachment | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  // Uploaded custom handwriting font
  const [customFont, setCustomFont] = useState<CustomFontInfo | null>(null);
  const [fontCoverage, setFontCoverage] = useState<FontCoverageReport | null>(null);
  const [fontLoading, setFontLoading] = useState(false);
  const [fontUploading, setFontUploading] = useState(false);
  const [fontError, setFontError] = useState<string | null>(null);
  const [allowFallbackOnce, setAllowFallbackOnce] = useState(false);
  const fontInputRef = useRef<HTMLInputElement | null>(null);

  // Generation state & multi-page results
  const [isGenerating, setIsGenerating] = useState(false);
  const [regeneratingPageNum, setRegeneratingPageNum] = useState<number | null>(null);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [renderedPages, setRenderedPages] = useState<RenderedPage[]>([]);
  const [plannedOutline, setPlannedOutline] = useState<string[]>([]);
  const [failedChunks, setFailedChunks] = useState<number[][]>([]);
  const [restoredDraftBanner, setRestoredDraftBanner] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setNoteLang(effectiveMedium);
  }, [effectiveMedium]);

  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
    if (initialSubject) setSubject(initialSubject);
    if (initialDetailLevel) setDetailLevel(initialDetailLevel);
  }, [initialTopic, initialSubject, initialDetailLevel]);

  // Reset explicit fallback approval when user switches font or language
  useEffect(() => {
    setAllowFallbackOnce(false);
  }, [customFont?.id, noteLang]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Load any previously uploaded custom handwriting font from server
  const fetchAndRegisterFont = useCallback(async () => {
    setFontLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/handwriting-font', { headers, cache: 'no-store' });
      if (!res.ok) return;
      const payload = (await res.json().catch(() => ({}))) as { font?: CustomFontInfo | null };
      const info = payload.font ?? null;
      if (!info) {
        setCustomFont(null);
        setFontCoverage(null);
        return;
      }
      setCustomFont(info);
      try {
        const loaded = await loadAndRegisterCustomFont(info.url, info.familyName, headers);
        setFontCoverage(loaded.coverage);
      } catch {
        setFontError('Could not load your saved handwriting font into the canvas renderer.');
      }
    } catch {
      // ignore transient network error
    } finally {
      setFontLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAndRegisterFont();
  }, [fetchAndRegisterFont]);

  const effectiveFontFamily = useMemo(() => {
    if (!customFont) return null;
    const baseLang: 'en' | 'hi' = noteLang === 'hi' ? 'hi' : 'en';
    if (allowFallbackOnce && fontCoverage?.missingScripts.includes(baseLang)) {
      return null;
    }
    return customFont.familyName;
  }, [customFont, allowFallbackOnce, fontCoverage, noteLang]);

  // Detect unsupported language/script in custom font (NEVER silently substitute!)
  const coverageWarning = useMemo(() => {
    if (!customFont || !fontCoverage) return null;
    const inferredLang: 'en' | 'hi' =
      noteLang === 'hi' || containsDevanagari(topic) || containsDevanagari(uploadedDoc?.textContent || '')
        ? 'hi'
        : 'en';
    return buildCoverageWarningMessage(fontCoverage, inferredLang, customFont.originalName);
  }, [customFont, fontCoverage, noteLang, topic, uploadedDoc?.textContent]);

  // Restore saved partial/completed draft from localStorage once on mount
  useEffect(() => {
    const saved = loadDraft();
    if (!saved || initialTopic) return;
    let active = true;
    (async () => {
      setTopic(saved.topic);
      setSubject(saved.subject);
      setDetailLevel(saved.detailLevel);
      setPaperTheme(saved.paperTheme);
      setNoteLang(saved.noteMedium);
      setPageCount(saved.pageCount);
      setPlannedOutline(saved.outline || []);
      setFailedChunks(saved.failedChunks || []);
      const restored: RenderedPage[] = [];
      for (const p of saved.pages) {
        try {
          const pngUrl = await renderHandwrittenNotesToPng(p.data, {
            paperTheme: saved.paperTheme,
            customFontFamily: null,
            pageNumber: p.pageNumber,
            totalPages: saved.pageCount,
          });
          if (!active) return;
          restored.push({ pageNumber: p.pageNumber, data: p.data, pngUrl });
        } catch {
          // skip unreadable page
        }
      }
      if (active && restored.length > 0) {
        setRenderedPages(restored.sort((a, b) => a.pageNumber - b.pageNumber));
        setRestoredDraftBanner(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [initialTopic]);

  // Live re-render all generated pages when paper theme or active font changes
  useEffect(() => {
    if (renderedPages.length === 0) return;
    let active = true;
    const rerenderAll = async () => {
      try {
        const total = renderedPages.length;
        const updated: RenderedPage[] = [];
        for (const item of renderedPages) {
          const pngUrl = await renderHandwrittenNotesToPng(item.data, {
            paperTheme,
            customFontFamily: effectiveFontFamily,
            pageNumber: item.pageNumber,
            totalPages: total,
          });
          if (!active) return;
          updated.push({ ...item, pngUrl });
        }
        if (active) setRenderedPages(updated);
      } catch {
        if (active) {
          setFontError('Could not re-render handwritten pages with the selected font or paper theme.');
        }
      }
    };
    void rerenderAll();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paperTheme, effectiveFontFamily]);

  // Handle custom handwriting font file upload
  const handleFontUpload = async (file: File | undefined) => {
    if (!file) return;
    setFontError(null);

    const ext = getFontExtension(file.name);
    if (!ext) {
      setFontError('Unsupported font file. Please upload a .ttf, .otf, .woff, or .woff2 file.');
      return;
    }
    if (file.size < 32 || file.size > MAX_FONT_SIZE_BYTES) {
      setFontError('Font file size must be under 5 MB.');
      return;
    }

    setFontUploading(true);
    try {
      const base64 = await fileToBase64(file);
      const authHeaders = await getAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      });
      const res = await fetch('/api/handwriting-font', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: file.name, base64 }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        font?: CustomFontInfo;
        error?: string;
      };
      if (!res.ok || !payload.font) {
        setFontError(payload.error || 'Could not upload your handwriting font.');
        return;
      }

      clearCustomFontCache();
      setCustomFont(payload.font);
      const loadHeaders = await getAuthHeaders();
      const loaded = await loadAndRegisterCustomFont(
        payload.font.url,
        payload.font.familyName,
        loadHeaders
      );
      setFontCoverage(loaded.coverage);
      setAllowFallbackOnce(false);
    } catch {
      setFontError('Network error while uploading your handwriting font.');
    } finally {
      setFontUploading(false);
      if (fontInputRef.current) fontInputRef.current.value = '';
    }
  };

  const handleRemoveFont = async () => {
    setFontError(null);
    try {
      const headers = await getAuthHeaders({ 'X-Requested-With': 'XMLHttpRequest' });
      const res = await fetch('/api/handwriting-font', { method: 'DELETE', headers });
      if (!res.ok) {
        setFontError('Could not remove your custom font.');
        return;
      }
      clearCustomFontCache();
      setCustomFont(null);
      setFontCoverage(null);
      setAllowFallbackOnce(false);
    } catch {
      setFontError('Network error while removing custom font.');
    }
  };

  // Handle source document upload (TXT, MD, CSV, PDF, PNG, JPEG, WebP)
  const handleDocumentUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_DOC_BYTES) {
      setError('Document must be under 8 MB.');
      return;
    }

    const lower = file.name.toLowerCase();
    const isText =
      file.type.startsWith('text/') ||
      lower.endsWith('.txt') ||
      lower.endsWith('.md') ||
      lower.endsWith('.csv');

    try {
      if (isText) {
        const textContent = (await file.text()).slice(0, 25_000);
        setUploadedDoc({
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          textContent,
        });
        if (!topic.trim()) {
          setTopic(file.name.replace(/\.[^.]+$/, ''));
        }
        return;
      }

      const supportedBinary = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
      if (!supportedBinary.includes(file.type)) {
        setError('Unsupported file format. Upload TXT, MD, CSV, PDF, PNG, JPEG, or WebP.');
        return;
      }

      const base64 = await fileToBase64(file);
      setUploadedDoc({
        name: file.name,
        mimeType: file.type,
        size: file.size,
        base64,
      });
      if (!topic.trim()) {
        setTopic(file.name.replace(/\.[^.]+$/, ''));
      }
    } catch {
      setError('Could not read the uploaded document.');
    } finally {
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  // Exact 10 successful generation requests per day (1 request = 1 use regardless of 1–20 pages)
  const effectiveLimit =
    quota?.limit && quota.limit > 0 ? quota.limit : MAX_DAILY_HANDWRITTEN_REQUESTS;
  const effectiveTz = quota?.timeZone || accessPolicy.resetTimeZone || 'Asia/Kolkata';
  const remaining = quota?.remaining ?? effectiveLimit;
  const limitReached = remaining <= 0;
  const limitMsg =
    quota?.message || getLimitReachedMessage(effectiveLimit, effectiveTz, 'request');
  const reminderText = hi
    ? accessPolicy.handwrittenNotesReminderTextHi
    : accessPolicy.handwrittenNotesReminderText;

  const fetchOutlineForPages = async (count: number, signal: AbortSignal): Promise<string[]> => {
    if (count <= 1 || !topic.trim()) return [];
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/student/generate', {
        method: 'POST',
        headers,
        signal,
        body: JSON.stringify({
          tool: 'notes-outline',
          topic: topic.trim(),
          subject: subject.trim(),
          level: studentLevel,
          pageCount: count,
          language: noteLang === 'hi' ? 'hi' : 'en',
          medium: noteLang,
        }),
      });
      if (!res.ok) return [];
      const json = (await res.json().catch(() => ({}))) as {
        data?: { outline?: Array<{ heading?: string }> | string[] };
      };
      const raw = json.data?.outline;
      if (!Array.isArray(raw)) return [];
      const seen = new Set<string>();
      const cleaned: string[] = [];
      for (const item of raw) {
        const heading = (typeof item === 'string' ? item : item?.heading || '').trim();
        const key = heading.toLowerCase();
        if (heading && !seen.has(key)) {
          seen.add(key);
          cleaned.push(heading);
        }
      }
      return cleaned.slice(0, count);
    } catch {
      return [];
    }
  };

  const persistDraftState = (
    pagesMap: Map<number, RenderedPage>,
    outline: string[],
    nextFailed: number[][],
    totalPages: number
  ) => {
    const pagesArr = Array.from(pagesMap.values())
      .sort((a, b) => a.pageNumber - b.pageNumber)
      .map((p) => ({ pageNumber: p.pageNumber, data: p.data }));
    if (pagesArr.length === 0) return;
    saveDraft({
      topic: topic.trim(),
      subject: subject.trim(),
      detailLevel,
      paperTheme,
      noteMedium: noteLang,
      pageCount: totalPages,
      outline,
      pages: pagesArr,
      failedChunks: nextFailed,
      updatedAt: Date.now(),
    });
  };

  const runChunkRequest = async (
    chunkPageNums: number[],
    totalPages: number,
    outline: string[],
    renderedSoFar: Map<number, RenderedPage>,
    signal: AbortSignal
  ): Promise<{ ok: boolean; errorMsg?: string }> => {
    const avoidHeadings = Array.from(renderedSoFar.values())
      .map((p) => p.data.title)
      .filter(Boolean);
    const chunkOutline = chunkPageNums.map(
      (num) => outline[num - 1] || `${topic.trim() || 'Topic'} — Part ${num}`
    );

    const headers = await getAuthHeaders({
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    });
    const res = await fetch('/api/student/handwritten-notes', {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify({
        topic: topic.trim(),
        subject: subject.trim(),
        detailLevel,
        language: noteLang === 'hi' ? 'hi' : 'en',
        medium: noteLang,
        level: studentLevel,
        pageCount: chunkPageNums.length,
        plannedOutline: chunkOutline,
        avoidHeadings,
        targetPageNumber: chunkPageNums.length === 1 ? chunkPageNums[0] : undefined,
        document: uploadedDoc
          ? {
              name: uploadedDoc.name,
              mimeType: uploadedDoc.mimeType,
              textContent: uploadedDoc.textContent,
              base64: uploadedDoc.base64,
            }
          : null,
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      const errPayload = (await res.json().catch(() => ({}))) as {
        error?: string;
        quota?: ImageQuotaStatus;
      };
      if (errPayload.quota) onQuotaUpdate(errPayload.quota);
      return {
        ok: false,
        errorMsg:
          errPayload.error ||
          `Chunk (pages ${chunkPageNums[0]}–${chunkPageNums[chunkPageNums.length - 1]}) failed.`,
      };
    }

    if (contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamError: string | undefined;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          const lines = block.split('\n');
          let eventName = 'message';
          let dataStr = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            if (line.startsWith('data:')) dataStr += line.slice(5).trim();
          }
          if (!dataStr) continue;
          let parsed: Record<string, unknown>;
          try {
            parsed = JSON.parse(dataStr) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (eventName === 'progress') {
            if (typeof parsed.message === 'string') setProgressMsg(parsed.message);
          } else if (eventName === 'page') {
            const pageData = parsed.page as HandwrittenNoteData | undefined;
            const localIdx = Math.max(0, (Number(parsed.pageNumber) || 1) - 1);
            const realNum = chunkPageNums[localIdx] ?? chunkPageNums[chunkPageNums.length - 1];
            if (pageData) {
              const incomingFp = fingerprintDiagramSvg(pageData.diagramSvg);
              const existingFps = new Set(
                Array.from(renderedSoFar.entries())
                  .filter(([num]) => num !== realNum)
                  .map(([, rp]) => fingerprintDiagramSvg(rp.data.diagramSvg))
                  .filter(Boolean)
              );
              const incomingLabel = (pageData.diagramLabel || '').trim().toLowerCase();
              const existingLabels = new Set(
                Array.from(renderedSoFar.entries())
                  .filter(([num]) => num !== realNum)
                  .map(([, rp]) => (rp.data.diagramLabel || '').trim().toLowerCase())
                  .filter((l) => l.length >= 6)
              );
              const dedupedPageData: HandwrittenNoteData =
                (incomingFp && existingFps.has(incomingFp)) ||
                (incomingLabel.length >= 6 && existingLabels.has(incomingLabel))
                  ? { ...pageData, diagramSvg: '', diagramLabel: '' }
                  : pageData;
              setProgressMsg(`Rendering page ${realNum} of ${totalPages}…`);
              const pngUrl = await renderHandwrittenNotesToPng(dedupedPageData, {
                paperTheme,
                customFontFamily: effectiveFontFamily,
                pageNumber: realNum,
                totalPages,
              });
              renderedSoFar.set(realNum, { pageNumber: realNum, data: dedupedPageData, pngUrl });
              setProgressPercent(Math.min(96, Math.round((renderedSoFar.size / totalPages) * 90) + 6));
              setRenderedPages(
                Array.from(renderedSoFar.values()).sort((a, b) => a.pageNumber - b.pageNumber)
              );
            }
          } else if (eventName === 'error') {
            if (parsed.quota) onQuotaUpdate(parsed.quota as ImageQuotaStatus);
            streamError =
              typeof parsed.error === 'string'
                ? parsed.error
                : `Chunk (pages ${chunkPageNums[0]}–${chunkPageNums[chunkPageNums.length - 1]}) failed.`;
          } else if (eventName === 'done') {
            if (parsed.quota) onQuotaUpdate(parsed.quota as ImageQuotaStatus);
          }
        }
      }
      if (streamError) return { ok: false, errorMsg: streamError };
      const allPresent = chunkPageNums.every((n) => renderedSoFar.has(n));
      return allPresent
        ? { ok: true }
        : { ok: false, errorMsg: `Some pages in chunk ${chunkPageNums.join(', ')} did not finish.` };
    }

    // Non-streaming JSON fallback
    const payload = (await res.json().catch(() => ({}))) as {
      notes?: HandwrittenNoteData;
      pages?: HandwrittenNoteData[];
      quota?: ImageQuotaStatus;
      error?: string;
    };
    if (payload.quota) onQuotaUpdate(payload.quota);
    const list = payload.pages?.length ? payload.pages : payload.notes ? [payload.notes] : [];
    if (list.length === 0) {
      return { ok: false, errorMsg: payload.error || 'Could not generate handwritten notes.' };
    }
    for (let i = 0; i < list.length && i < chunkPageNums.length; i++) {
      const realNum = chunkPageNums[i];
      const pngUrl = await renderHandwrittenNotesToPng(list[i], {
        paperTheme,
        customFontFamily: effectiveFontFamily,
        pageNumber: realNum,
        totalPages,
      });
      renderedSoFar.set(realNum, { pageNumber: realNum, data: list[i], pngUrl });
    }
    setRenderedPages(Array.from(renderedSoFar.values()).sort((a, b) => a.pageNumber - b.pageNumber));
    return { ok: true };
  };

  const generateNotes = async (e?: React.FormEvent, onlyChunks?: number[][]) => {
    if (e) e.preventDefault();
    if (!topic.trim() && !uploadedDoc) {
      setError(
        hi
          ? 'कृपया कोई विषय लिखें या दस्तावेज़ अपलोड करें।'
          : 'Please enter a topic or upload a document to generate handwritten notes.'
      );
      return;
    }
    if (limitReached) {
      setError(limitMsg);
      return;
    }
    if (coverageWarning && !allowFallbackOnce) {
      setError(
        hi
          ? 'अपलोड किया गया फ़ॉन्ट चुनी गई भाषा को सपोर्ट नहीं करता। कृपया फ़ॉन्ट बदलें, भाषा बदलें, या नीचे फ़ॉलबैक की अनुमति दें।'
          : 'Your uploaded font does not support the selected language. Upload a compatible font, switch language, or approve fallback below.'
      );
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const isRetry = Array.isArray(onlyChunks) && onlyChunks.length > 0;
    setError(null);
    setRestoredDraftBanner(false);
    setIsGenerating(true);

    const renderedSoFar = new Map<number, RenderedPage>();
    if (isRetry) {
      for (const p of renderedPages) {
        renderedSoFar.set(p.pageNumber, p);
      }
    } else {
      setRenderedPages([]);
      setFailedChunks([]);
    }

    let outline = isRetry ? plannedOutline : [];
    const totalPages = pageCount;

    try {
      if (!isRetry && totalPages > 1) {
        setProgressPercent(4);
        setProgressMsg(
          hi ? 'हर पेज के लिए अनूठी रूपरेखा तैयार हो रही है…' : 'Planning unique non-overlapping outline for each page…'
        );
        outline = await fetchOutlineForPages(totalPages, controller.signal);
        setPlannedOutline(outline);
      }

      // Send ALL requested pages (1–20) in ONE backend request so 10 or 20 pages = EXACTLY 1 daily usage count!
      const chunks = isRetry
        ? onlyChunks
        : buildChunks(
            Array.from({ length: totalPages }, (_, i) => i + 1),
            Math.max(20, totalPages)
          );

      const newFailed: number[][] = [];
      let lastError = '';

      for (let c = 0; c < chunks.length; c++) {
        const chunk = chunks[c];
        setProgressPercent(Math.max(8, Math.round((renderedSoFar.size / totalPages) * 90) + 6));
        setProgressMsg(
          chunks.length > 1
            ? `Generating chunk ${c + 1}/${chunks.length} (pages ${chunk[0]}–${chunk[chunk.length - 1]} of ${totalPages})…`
            : `Generating ${totalPages} handwritten page${totalPages === 1 ? '' : 's'}…`
        );
        const result = await runChunkRequest(chunk, totalPages, outline, renderedSoFar, controller.signal);
        if (!result.ok) {
          newFailed.push(chunk);
          lastError = result.errorMsg || 'Chunk generation failed.';
        }
        persistDraftState(renderedSoFar, outline, newFailed, totalPages);
      }

      setFailedChunks(newFailed);
      if (newFailed.length > 0) {
        setError(
          `${lastError} (${renderedSoFar.size}/${totalPages} pages saved safely — click "Retry Failed Chunk" below.)`
        );
      } else {
        setProgressPercent(100);
        setProgressMsg(
          `Completed ${renderedSoFar.size} unique page${renderedSoFar.size === 1 ? '' : 's'}!`
        );
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setError('Network error while generating handwritten notes. Completed pages remain saved.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerateSinglePage = async (targetPageNum: number) => {
    if (isGenerating || regeneratingPageNum !== null || limitReached) return;
    setRegeneratingPageNum(targetPageNum);
    setError(null);
    const controller = new AbortController();
    const mapCopy = new Map<number, RenderedPage>();
    for (const p of renderedPages) {
      if (p.pageNumber !== targetPageNum) mapCopy.set(p.pageNumber, p);
    }
    try {
      const result = await runChunkRequest([targetPageNum], renderedPages.length || pageCount, plannedOutline, mapCopy, controller.signal);
      if (!result.ok) {
        setError(result.errorMsg || `Could not regenerate page ${targetPageNum}.`);
      } else {
        persistDraftState(mapCopy, plannedOutline, failedChunks, Math.max(pageCount, mapCopy.size));
      }
    } catch {
      setError(`Network error while regenerating page ${targetPageNum}.`);
    } finally {
      setRegeneratingPageNum(null);
    }
  };

  const handleDownloadSingle = (page: RenderedPage) => {
    const safeName = (page.data.title || topic || 'handwritten-notes')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const suffix = renderedPages.length > 1 ? `-page-${String(page.pageNumber).padStart(2, '0')}` : '';
    downloadDataUrl(page.pngUrl, `${safeName || 'handwritten-notes'}${suffix}.png`);
  };

  const handleDownloadAllZip = async () => {
    if (renderedPages.length === 0) return;
    setZipping(true);
    try {
      await downloadPagesAsZip(
        renderedPages.map((p) => ({ pageNumber: p.pageNumber, dataUrl: p.pngUrl })),
        topic || renderedPages[0].data.title || 'handwritten-notes'
      );
    } catch {
      setError('Could not bundle pages into a ZIP file. Try downloading individual pages.');
    } finally {
      setZipping(false);
    }
  };

  const handleDownloadAllPdf = () => {
    if (renderedPages.length === 0) return;
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      renderedPages.forEach((page, idx) => {
        if (idx > 0) pdf.addPage();
        pdf.addImage(page.pngUrl, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
      });
      const safeName = (topic || renderedPages[0].data.title || 'handwritten-notes')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      pdf.save(`${safeName || 'handwritten-notes'}-${renderedPages.length}p.pdf`);
    } catch {
      setError('Could not export PDF right now. Try downloading PNG or ZIP.');
    }
  };

  const handleAskInChat = () => {
    if (renderedPages.length === 0 || !onSendToChat) return;
    const first = renderedPages[0].data;
    const lines = [
      `Summarize and explain these ${renderedPages.length}-page handwritten notes on "${topic || first.title}":`,
      ...first.sections.map(
        (s) => `\n**${s.heading}**:\n${s.bullets.map((b) => `- ${b}`).join('\n')}`
      ),
    ];
    onSendToChat(lines.join('\n'));
  };

  const activeLightboxPage = lightboxIdx !== null ? renderedPages[lightboxIdx] : null;

  return (
    <div className="space-y-5">
      {/* Header + 10/10 daily request counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-[#F4F8FF] dark:bg-[#10182B] p-4">
        <div>
          <h3 className="font-display text-lg text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-[#004AC6] dark:text-[#60A5FA]" />
            <span>{hi ? 'हस्तलिखित नोट्स' : 'Handwritten Notes'}</span>
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            {hi
              ? '1, 2, 5, 10, 15 या 20 पेज एक साथ बनाएँ — अपने कस्टम फ़ॉन्ट, PNG/ZIP और PDF डाउनलोड के साथ (1 अनुरोध = 1 दैनिक उपयोग)।'
              : 'Generate 1, 2, 5, 10, 15, or 20 realistic ruled notebook pages in one request with custom fonts, PNG/ZIP, and PDF download (1 request = 1 daily use).'}
          </p>
        </div>

        <ToolkitQuotaChip quota={quota} medium={effectiveMedium} />
      </div>

      {/* Pre-generation reminder */}
      {accessPolicy.handwrittenNotesReminderEnabled && !limitReached && (
        <div
          role="note"
          data-testid="handwritten-reminder-banner"
          className="flex items-start gap-2.5 rounded-2xl border border-[#C7DBFF] dark:border-blue-500/35 bg-[#EFF5FF] dark:bg-blue-500/10 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:text-blue-100"
        >
          <Info className="h-4 w-4 text-[#004AC6] dark:text-[#60A5FA] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 dark:text-white">
              {hi ? 'दैनिक उपयोग नियम' : 'Daily usage rule'}
            </p>
            <p>{reminderText}</p>
            <p className="text-[11px] font-medium text-[#004AC6] dark:text-[#93C5FD] tabular-nums">
              {hi
                ? `आज शेष: ${remaining}/${effectiveLimit} अनुरोध · रीसेट समय क्षेत्र: ${effectiveTz}`
                : `Remaining today: ${remaining}/${effectiveLimit} requests · Resets daily (${effectiveTz}) · 1, 2, 5, 10, 15, or 20 pages = 1 use`}
            </p>
          </div>
        </div>
      )}

      {/* Custom Handwriting Font Upload Card */}
      <div
        data-testid="custom-font-panel"
        className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[#EBF2FF] dark:bg-blue-500/15 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <Type className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {hi ? 'कस्टम हैंडराइटिंग फ़ॉन्ट (.ttf, .otf, .woff, .woff2)' : 'Custom Handwriting Font (.ttf, .otf, .woff, .woff2)'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {customFont
                  ? `Active on every generated page: ${customFont.originalName} (${Math.round(customFont.sizeBytes / 1024)} KB)`
                  : fontLoading
                  ? 'Checking saved custom font…'
                  : 'Upload your own handwriting font file (max 5 MB) to apply it directly to all generated PNG pages.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fontInputRef}
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              className="hidden"
              onChange={(e) => void handleFontUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fontInputRef.current?.click()}
              disabled={fontUploading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7DBFF] dark:border-blue-500/40 bg-[#F4F8FF] dark:bg-blue-500/10 hover:bg-[#EBF2FF] text-[#004AC6] dark:text-[#93C5FD] px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {fontUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{customFont ? 'Replace Font' : 'Upload Font'}</span>
            </button>
            {customFont && (
              <button
                type="button"
                onClick={() => void handleRemoveFont()}
                aria-label="Remove uploaded font"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-500 hover:text-red-600 hover:border-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Live specimen & script coverage badges */}
        {customFont && fontCoverage && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAFF] dark:bg-[#0B1221] border border-[#E4E7F5] dark:border-slate-800 px-3.5 py-2.5">
            <p
              className="text-base text-[#1641B3] dark:text-blue-200 truncate"
              style={{ fontFamily: `"${customFont.familyName}"` }}
            >
              {noteLang === 'hi'
                ? 'आपकी हस्तलिखित नोटबुक — क ख ग 123'
                : 'Your neat handwritten study notes — ABC 123'}
            </p>
            <div className="flex items-center gap-1.5 text-[11px] font-medium shrink-0">
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 ${
                  fontCoverage.latin
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                {fontCoverage.latin ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                EN
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 ${
                  fontCoverage.devanagari
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                {fontCoverage.devanagari ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                HI
              </span>
            </div>
          </div>
        )}

        {fontError && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{fontError}</span>
          </p>
        )}

        {coverageWarning && (
          <div
            role="alert"
            data-testid="font-coverage-warning"
            className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/12 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{coverageWarning}</p>
            </div>
            {!allowFallbackOnce && (
              <button
                type="button"
                onClick={() => setAllowFallbackOnce(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white dark:bg-amber-900/40 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100"
              >
                Allow temporary system font for this language
              </button>
            )}
          </div>
        )}
      </div>

      {/* Generation Form */}
      <form onSubmit={(e) => void generateNotes(e)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="sm:col-span-2 block">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'विषय या अध्याय' : 'Topic or Chapter'}
            </span>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                hi
                  ? 'जैसे: प्रकाश संश्लेषण, न्यूटन के गति के नियम...'
                  : 'e.g., Photosynthesis, Newton’s Laws of Motion...'
              }
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#004AC6] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {hi ? 'विषय (वैकल्पिक)' : 'Subject (optional)'}
            </span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={hi ? 'जैसे: विज्ञान' : 'e.g., Biology'}
              className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#004AC6] focus:outline-none"
            />
          </label>
        </div>

        {/* Document Upload Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={docInputRef}
            type="file"
            accept=".txt,.md,.csv,.pdf,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => void handleDocumentUpload(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => docInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#B6C8EA] dark:border-slate-600 bg-white dark:bg-[#0D1526] hover:bg-[#F4F8FF] dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#60A5FA]" />
            <span>{uploadedDoc ? 'Change Document' : 'Upload Document (TXT, MD, PDF, Image)'}</span>
          </button>
          {uploadedDoc && (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#EBF2FF] dark:bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-[#004AC6] dark:text-[#93C5FD]">
              <span className="max-w-[200px] truncate">{uploadedDoc.name}</span>
              <button
                type="button"
                aria-label="Remove document"
                onClick={() => setUploadedDoc(null)}
                className="hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )}
        </div>

        {/* Page Count Selector (1 to 20 pages in ONE request) */}
        <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0D1526] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {hi ? 'पेजों की संख्या चुनें (1–20)' : 'Number of Pages (1 to 20)'}
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {pageCount} page{pageCount === 1 ? '' : 's'} = <strong>1 daily request</strong> (no page credits)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" data-testid="handwritten-page-presets">
              {PAGE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`page-preset-${preset}`}
                  onClick={() => setPageCount(preset)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
                    pageCount === preset
                      ? 'bg-[#004AC6] text-white'
                      : 'bg-[#F2F5FC] dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#E4EDFF]'
                  }`}
                >
                  {preset === 1 ? '1 Page' : `${preset} Pages`}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={20}
                value={pageCount}
                aria-label="Page count"
                onChange={(e) => {
                  const val = Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 1)));
                  setPageCount(val);
                }}
                className="w-14 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-2 py-1 text-center text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            value={pageCount}
            aria-label="Select number of pages from 1 to 20"
            onChange={(e) => setPageCount(Number(e.target.value))}
            className="w-full accent-[#004AC6]"
          />
        </div>

        {/* Detail, Paper, Language & Generate */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] p-1">
            {(['short', 'detailed'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDetailLevel(lvl)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  detailLevel === lvl
                    ? 'bg-[#004AC6] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800'
                }`}
              >
                {lvl === 'short' ? (hi ? 'संक्षिप्त' : 'Short') : hi ? 'विस्तृत' : 'Detailed'}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] p-1">
            {(
              [
                { id: 'classic', label: hi ? 'सफ़ेद रूल्ड' : 'Classic Ruled' },
                { id: 'cream', label: hi ? 'क्रीम पेज' : 'Warm Cream' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaperTheme(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  paperTheme === opt.id
                    ? 'bg-[#EBF2FF] text-[#004AC6] dark:bg-blue-500/25 dark:text-[#93C5FD]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] p-1">
            {(['en', 'hi'] as const).map((lng) => (
              <button
                key={lng}
                type="button"
                onClick={() => setNoteLang(lng)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  noteLang === lng
                    ? 'bg-[#EBF2FF] text-[#004AC6] dark:bg-blue-500/25 dark:text-[#93C5FD]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800'
                }`}
              >
                {lng === 'en' ? 'English' : 'हिंदी'}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={isGenerating || limitReached}
            className="ml-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-5 py-2.5 text-xs font-semibold shadow-sm shadow-[#004AC6]/25 transition-all disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  {hi
                    ? `${pageCount} पेज बनाए जा रहे हैं...`
                    : `Generating ${pageCount} Page${pageCount === 1 ? '' : 's'}…`}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>
                  {hi
                    ? `${pageCount} पेज बनाएँ`
                    : `Generate ${pageCount} Page${pageCount === 1 ? '' : 's'}`}
                </span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Live Generation Progress Bar */}
      {isGenerating && (
        <div
          role="status"
          data-testid="handwritten-progress"
          className="rounded-2xl border border-[#C7DBFF] dark:border-blue-500/35 bg-[#F4F8FF] dark:bg-blue-500/10 p-4 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#004AC6] dark:text-[#93C5FD]">
            <span className="truncate">{progressMsg || 'Working on your notes…'}</span>
            <span className="tabular-nums shrink-0">{progressPercent}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-blue-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#004AC6] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Limit Reached Banner */}
      <ToolkitLimitReachedBanner quota={quota} medium={effectiveMedium} />

      {restoredDraftBanner && !isGenerating && renderedPages.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C7DBFF] dark:border-blue-500/35 bg-[#EFF5FF] dark:bg-blue-500/10 px-4 py-2.5 text-xs text-slate-700 dark:text-blue-100">
          <span>
            {hi
              ? `पिछला सेव किया गया ड्राफ्ट बहाल किया गया (${renderedPages.length} पेज)।`
              : `Restored saved draft (${renderedPages.length} page${renderedPages.length === 1 ? '' : 's'}).`}
          </span>
          <button
            type="button"
            onClick={() => {
              saveDraft(null);
              setRenderedPages([]);
              setPlannedOutline([]);
              setFailedChunks([]);
              setRestoredDraftBanner(false);
            }}
            className="rounded-lg border border-[#C7DBFF] dark:border-blue-500/40 bg-white dark:bg-[#0B1221] px-2.5 py-1 text-[11px] font-semibold text-[#004AC6] dark:text-[#93C5FD] hover:bg-[#DCE9FF]"
          >
            {hi ? 'ड्राफ्ट हटाएँ' : 'Clear Draft'}
          </button>
        </div>
      )}

      {error && !limitReached && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {failedChunks.length > 0 && !isGenerating && (
            <button
              type="button"
              data-testid="retry-failed-chunk-btn"
              onClick={() => void generateNotes(undefined, failedChunks)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 text-[11px] font-semibold shrink-0"
            >
              <RefreshCw className="h-3 w-3" />
              <span>{hi ? 'असफल भाग पुनः प्रयास करें' : 'Retry Failed Chunk'}</span>
            </button>
          )}
        </div>
      )}

      {/* Generated Pages Gallery + Bulk ZIP Download */}
      {renderedPages.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {renderedPages.length} generated page{renderedPages.length === 1 ? '' : 's'} ready
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void generateNotes()}
                disabled={isGenerating || limitReached}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF] dark:hover:bg-slate-800 disabled:opacity-45"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{hi ? 'पुनः बनाएँ' : 'Regenerate'}</span>
              </button>
              {onSendToChat && (
                <button
                  type="button"
                  onClick={handleAskInChat}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF] dark:hover:bg-slate-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{hi ? 'चैट में समझाएँ' : 'Explain in Chat'}</span>
                </button>
              )}
              <button
                type="button"
                data-testid="handwritten-download-pdf-btn"
                onClick={handleDownloadAllPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-1.5 text-xs font-semibold shadow-sm"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{hi ? 'PDF डाउनलोड' : 'Download PDF'}</span>
              </button>
              {renderedPages.length > 1 ? (
                <button
                  type="button"
                  onClick={() => void handleDownloadAllZip()}
                  disabled={zipping}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] hover:bg-[#EFF4FF] text-slate-800 dark:text-slate-100 px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  {zipping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Archive className="h-3.5 w-3.5" />}
                  <span>{zipping ? 'Packing ZIP…' : `Download ZIP (${renderedPages.length}p)`}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDownloadSingle(renderedPages[0])}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] hover:bg-[#EFF4FF] text-slate-800 dark:text-slate-100 px-3.5 py-1.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PNG</span>
                </button>
              )}
            </div>
          </div>

          <div
            className={
              renderedPages.length === 1
                ? 'flex justify-center'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
            }
          >
            {renderedPages.map((page, idx) => (
              <div
                key={page.pageNumber}
                className={`rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden shadow-sm ${
                  renderedPages.length === 1 ? 'w-full max-w-[780px]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#E4E7F5] dark:border-slate-800 bg-[#F8FAFF] dark:bg-[#10182B]">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                    Page {page.pageNumber} · {page.data.title}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleRegenerateSinglePage(page.pageNumber)}
                      disabled={isGenerating || regeneratingPageNum !== null || limitReached}
                      aria-label={`Regenerate Page ${page.pageNumber}`}
                      title={`Regenerate Page ${page.pageNumber}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] text-slate-600 dark:text-slate-300 hover:text-[#004AC6] hover:border-[#004AC6]/50 px-2 py-1 text-[10px] font-semibold disabled:opacity-40"
                    >
                      <RefreshCw className={`h-3 w-3 ${regeneratingPageNum === page.pageNumber ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">{`Regenerate Page ${page.pageNumber}`}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      aria-label={`Preview page ${page.pageNumber}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#004AC6] hover:bg-[#EBF2FF]"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSingle(page)}
                      aria-label={`Download page ${page.pageNumber}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#EBF2FF] dark:bg-blue-500/20 text-[#004AC6] dark:text-[#93C5FD] px-2 py-1 text-[11px] font-semibold hover:bg-[#DCE9FF]"
                    >
                      <Download className="h-3 w-3" />
                      <span>PNG</span>
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="block w-full bg-slate-100 dark:bg-[#0B1221] p-2 cursor-zoom-in"
                >
                  <img
                    src={page.pngUrl}
                    alt={`Page ${page.pageNumber}: ${page.data.title}`}
                    className="w-full rounded-md shadow border border-slate-300/60 dark:border-slate-700"
                  />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        !isGenerating && (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0D1526]/70 py-12 px-6 text-center">
            <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-[#EBF2FF] dark:bg-blue-500/15 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center">
              <ImageIcon className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {hi
                ? 'ऊपर विषय लिखें या दस्तावेज़ अपलोड करें और 1–20 पेज बनाएँ'
                : 'Enter a topic or upload a document to generate 1–20 notebook pages'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {hi
                ? 'उदाहरण: प्रकाश संश्लेषण, सौर मंडल, द्विघात समीकरण'
                : 'Upload your custom handwriting font above to apply it across every generated page.'}
            </p>
          </div>
        )
      )}

      {/* Full-size Page Preview Lightbox */}
      {activeLightboxPage && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-slate-950/85 backdrop-blur-sm p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Page ${activeLightboxPage.pageNumber} full preview`}
        >
          <div className="flex items-center justify-between gap-3 text-white mb-3 shrink-0">
            <div className="text-xs sm:text-sm font-semibold truncate">
              Page {activeLightboxPage.pageNumber} of {renderedPages.length} — {activeLightboxPage.data.title}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleDownloadSingle(activeLightboxPage)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close preview"
                className="rounded-xl bg-white/10 hover:bg-white/20 p-2 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center min-h-0 relative">
            {renderedPages.length > 1 && (
              <button
                type="button"
                disabled={lightboxIdx <= 0}
                onClick={() => setLightboxIdx((i) => (i !== null ? Math.max(0, i - 1) : 0))}
                aria-label="Previous page"
                className="absolute left-2 z-10 rounded-full bg-white/15 hover:bg-white/25 p-2.5 text-white disabled:opacity-30"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <div className="max-h-full overflow-auto rounded-xl bg-white/5 p-2">
              <img
                src={activeLightboxPage.pngUrl}
                alt={`Page ${activeLightboxPage.pageNumber} preview`}
                className="max-h-[80vh] w-auto rounded-lg shadow-2xl"
              />
            </div>
            {renderedPages.length > 1 && (
              <button
                type="button"
                disabled={lightboxIdx >= renderedPages.length - 1}
                onClick={() =>
                  setLightboxIdx((i) => (i !== null ? Math.min(renderedPages.length - 1, i + 1) : 0))
                }
                aria-label="Next page"
                className="absolute right-2 z-10 rounded-full bg-white/15 hover:bg-white/25 p-2.5 text-white disabled:opacity-30"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
      <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 pt-1">
        {getStudyAidDisclaimer(effectiveMedium)}
      </p>
    </div>
  );
}
