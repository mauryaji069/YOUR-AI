import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bold,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  FolderOpen,
  Grid3X3,
  Highlighter,
  Italic,
  LayoutTemplate,
  Loader2,
  Menu,
  Palette,
  PenTool,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Underline,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CustomFontInfo, ImageQuotaStatus, Language } from '../../types';
import { getAuthHeaders } from '../../utils/apiAuth';
import {
  blocksToEditableText,
  extractTextFromDocx,
  parseRawTextToBlocks,
  SAMPLE_HINDI_TEXT,
  SAMPLE_STARTER_TEXT,
  type DocModeType,
  type DocumentBlock,
} from '../../utils/documentBlocks';
import { GOOGLE_HANDWRITING_FONTS } from '../../utils/fontLibrary';
import {
  DEFAULT_INK_COLORS,
  DARK_PAPER_INK_COLORS,
  DEFAULT_NOTEBOOK_SETTINGS,
  getTemplateById,
  INK_COLOR_PRESETS,
  INK_ROLE_LABELS,
  NOTEBOOK_TEMPLATES,
  PAPER_SIZES_MM,
  type BindingSide,
  type FontWeightChoice,
  type InkRoleKey,
  type NotebookSettings,
  type PageOrientation,
  type PaperSizeId,
} from '../../utils/notebookTemplates';
import {
  deleteProjectLocally,
  exportNotebookToPdf,
  loadSavedProjects,
  printNotebookPages,
  renderNotebookDocumentPages,
  saveProjectLocally,
  type RenderedNotebookPage,
  type SavedHandwrittenProject,
} from '../../utils/handwrittenEngine';
import { loadAndRegisterCustomFont } from '../../utils/customFont';
import { BrandLogo } from '../BrandLogo';
import { TemplateGalleryPanel } from './TemplateGalleryPanel';
import { FontManagerPanel } from './FontManagerPanel';
import { getStudyAidDisclaimer } from '../../utils/i18n';
import type { StudentLevel, StudyMedium } from '../../utils/studyScope';
import { ToolkitLimitReachedBanner, ToolkitQuotaChip } from '../toolkit/ToolkitQuotaBanner';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

type StudioTab = 'content' | 'pages' | 'fonts' | 'inks' | 'layout';

const SUBMISSION_FORMATS = [
  'College / UG Assignment',
  'Class 12 / School Assignment',
  'Lab Record / Practical File',
  'Essay / Long Answer',
  'Project Report',
] as const;

const TARGET_LENGTH_OPTIONS = [
  { id: 'auto', label: 'Auto length' },
  { id: '300 words (~1-2 pages)', label: '300 words (1–2p)' },
  { id: '600 words (~2-3 pages)', label: '600 words (2–3p)' },
  { id: '1000 words (~4-5 pages)', label: '1000 words (4–5p)' },
  { id: '1500+ words (~6+ pages)', label: '1500+ words (6+p)' },
] as const;

interface HandwrittenStudioViewProps {
  language: Language;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  uid: string | null;
  onOpenMobileSidebar: () => void;
  initialMode?: DocModeType;
  initialText?: string;
  initialTitle?: string;
  initialSubject?: string;
  quota?: ImageQuotaStatus | null;
  onQuotaUpdate?: (q: ImageQuotaStatus) => void;
}

export function HandwrittenStudioView({
  language,
  medium,
  studentLevel = 'College / UG',
  uid,
  onOpenMobileSidebar,
  initialMode = 'assignment',
  initialText,
  initialTitle,
  initialSubject,
  quota = null,
  onQuotaUpdate,
}: HandwrittenStudioViewProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';
  const isLimitReached = Boolean(quota && quota.remaining <= 0);
  const [activeTab, setActiveTab] = useState<StudioTab>('content');
  const [mobilePane, setMobilePane] = useState<'controls' | 'preview'>('controls');

  const [projectId, setProjectId] = useState<string>(() => `hw_${Date.now().toString(36)}`);
  const [docTitle, setDocTitle] = useState(initialTitle || 'Photosynthesis — Complete Notes');
  const [subject, setSubject] = useState(initialSubject || 'Biology');
  const [docType, setDocType] = useState<DocModeType>(initialMode);
  const [aiPrompt, setAiPrompt] = useState('');
  const [preserveFacts, setPreserveFacts] = useState(true);
  const [targetLength, setTargetLength] = useState<string>('auto');
  const [submissionFormat, setSubmissionFormat] = useState<string>(SUBMISSION_FORMATS[0]);
  const [includeReferences, setIncludeReferences] = useState<boolean>(true);
  const [rawText, setRawText] = useState<string>(initialText || SAMPLE_STARTER_TEXT);
  const [settings, setSettings] = useState<NotebookSettings>(() => ({
    ...DEFAULT_NOTEBOOK_SETTINGS,
    inkColors: { ...DEFAULT_INK_COLORS },
  }));
  const [selectedInkRole, setSelectedInkRole] = useState<InkRoleKey>('question');

  // Custom uploaded font metadata
  const [customFont, setCustomFont] = useState<CustomFontInfo | null>(null);

  // Uploaded document attachment (for PDF/image sent to AI)
  const [pendingDocAttachment, setPendingDocAttachment] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);

  // Rendering & Pagination state
  const [renderedPages, setRenderedPages] = useState<RenderedNotebookPage[]>([]);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [zoom, setZoom] = useState(0.88);
  const [showAllGrid, setShowAllGrid] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Saved projects drawer
  const [savedOpen, setSavedOpen] = useState(false);
  const [savedProjects, setSavedProjects] = useState<SavedHandwrittenProject[]>(() =>
    loadSavedProjects(uid)
  );

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const docUploadRef = useRef<HTMLInputElement | null>(null);
  const renderSeqRef = useRef(0);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  // Load previously uploaded custom font once on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/handwriting-font', { headers });
        if (!res.ok) return;
        const json = (await res.json().catch(() => ({}))) as { font?: CustomFontInfo | null };
        if (active && json.font) {
          await loadAndRegisterCustomFont(json.font.url, json.font.familyName, headers).catch(() => {});
          setCustomFont(json.font);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [uid]);

  useEffect(() => {
    setSavedProjects(loadSavedProjects(uid));
  }, [uid]);

  useEffect(() => {
    if (initialMode) {
      setDocType(initialMode);
    }
    if (initialText) {
      setProjectId(`hw_${Date.now().toString(36)}`);
      setRawText(initialText);
      if (initialTitle) setDocTitle(initialTitle);
      if (initialSubject) setSubject(initialSubject);
    }
  }, [initialText, initialTitle, initialSubject, initialMode]);

  const parsedBlocks = useMemo<DocumentBlock[]>(
    () => parseRawTextToBlocks(rawText, docTitle),
    [rawText, docTitle]
  );

  // Live debounced HTML5 Canvas render (dynamic unlimited page count!)
  useEffect(() => {
    const seq = ++renderSeqRef.current;
    const timer = setTimeout(async () => {
      setIsRendering(true);
      setStatusError(null);
      try {
        const pages = await renderNotebookDocumentPages(parsedBlocks, settings, {
          title: docTitle,
          subject,
        });
        if (seq !== renderSeqRef.current) return;
        setRenderedPages(pages);
        setCurrentPageIdx((idx) => Math.min(idx, Math.max(0, pages.length - 1)));
      } catch (err) {
        if (seq !== renderSeqRef.current) return;
        setStatusError(err instanceof Error ? err.message : 'Unable to render handwritten pages.');
      } finally {
        if (seq === renderSeqRef.current) setIsRendering(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [parsedBlocks, settings, docTitle, subject]);

  const updateSettings = useCallback((patch: Partial<NotebookSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectTemplate = useCallback((templateId: string) => {
    const tpl = getTemplateById(templateId);
    setSettings((prev) => ({
      ...prev,
      templateId,
      showSpiral: Boolean(tpl.spiral),
      customPaperBg: null,
      customRuleColor: null,
      inkColors: tpl.darkInkFriendly
        ? { ...DARK_PAPER_INK_COLORS }
        : prev.templateId === 'slate-blueprint'
          ? { ...DEFAULT_INK_COLORS }
          : prev.inkColors,
    }));
  }, []);

  const handleSetInkColor = useCallback((role: InkRoleKey, hex: string) => {
    setSettings((prev) => ({
      ...prev,
      inkColors: { ...prev.inkColors, [role]: hex },
    }));
  }, []);

  const handleQuickCreateMode = (mode: DocModeType) => {
    setDocType(mode);
    setProjectId(`hw_${Date.now().toString(36)}`);
    setPendingDocAttachment(null);
    const starterByMode: Record<DocModeType, { title: string; subj: string; prompt: string }> = {
      notes: {
        title: 'New Study Notes',
        subj: 'Science',
        prompt: 'Create neat, structured handwritten notes on Photosynthesis with key definitions, formula, and bullet points.',
      },
      assignment: {
        title: 'New Academic Assignment',
        subj: 'Biology',
        prompt: 'Create an assignment on Photosynthesis with 15 questions and answers.',
      },
      qa: {
        title: 'Question & Answer Sheet',
        subj: 'Science',
        prompt: 'Create 12 exam-oriented Questions and Answers on Newton’s Laws of Motion.',
      },
      project: {
        title: 'College Project Report',
        subj: 'Environmental Science',
        prompt: 'Create a complete college project report on Renewable Energy Sources in India with Abstract, Objectives, Chapters, and Conclusion.',
      },
    };
    const cfg = starterByMode[mode];
    setDocTitle(cfg.title);
    setSubject(cfg.subj);
    setAiPrompt(cfg.prompt);
    setActiveTab('content');
    notify(hi ? `${cfg.title} मोड तैयार है` : `Switched to ${cfg.title}`);
  };

  // Inline formatting helper wrapping selected editor text
  const applyEditorWrap = (before: string, after: string, fallbackText: string) => {
    const el = editorRef.current;
    if (!el) {
      setRawText((prev) => `${prev}\n${before}${fallbackText}${after}`);
      return;
    }
    const start = el.selectionStart ?? rawText.length;
    const end = el.selectionEnd ?? rawText.length;
    const selected = rawText.slice(start, end) || fallbackText;
    const updated = `${rawText.slice(0, start)}${before}${selected}${after}${rawText.slice(end)}`;
    setRawText(updated);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + before.length + selected.length + after.length;
      el.setSelectionRange(pos, pos);
    });
  };

  // Import TXT / MD / DOCX / PDF
  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatusError(null);

    if (file.size > 8 * 1024 * 1024) {
      setStatusError('Uploaded file must be 8 MB or smaller.');
      return;
    }

    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.txt') || lower.endsWith('.md')) {
        const text = await file.text();
        setRawText(text);
        setDocTitle(file.name.replace(/\.[^.]+$/, ''));
        setPendingDocAttachment(null);
        notify(`Imported ${file.name}`);
      } else if (lower.endsWith('.docx')) {
        const buf = await file.arrayBuffer();
        const extracted = await extractTextFromDocx(buf);
        if (!extracted.trim()) {
          throw new Error('Could not find readable text inside this DOCX document.');
        }
        setRawText(extracted);
        setDocTitle(file.name.replace(/\.[^.]+$/, ''));
        setPendingDocAttachment(null);
        notify(`Extracted text from ${file.name}`);
      } else if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        const base64 = await fileToBase64(file);
        setPendingDocAttachment({ name: file.name, mimeType: 'application/pdf', base64 });
        setDocTitle(file.name.replace(/\.[^.]+$/, ''));
        notify(`Attached ${file.name} — click Generate with AI to convert into handwritten notes.`);
      } else {
        setStatusError('Supported document formats: .TXT, .MD, .DOCX, and .PDF.');
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not read this file.');
    }
  };

  // Call backend AI document generator
  const handleGenerateWithAi = async () => {
    const cleanPrompt = aiPrompt.trim();
    if (!cleanPrompt && !rawText.trim() && !pendingDocAttachment) {
      setStatusError(
        hi
          ? 'कृपया प्रॉम्प्ट लिखें, टेक्स्ट पेस्ट करें या डॉक्यूमेंट अपलोड करें।'
          : 'Enter a prompt, paste text, or attach a PDF document first.'
      );
      return;
    }

    setIsGeneratingAi(true);
    setStatusError(null);
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const optionNotes: string[] = [
        `Academic level: ${studentLevel}`,
        `Submission format: ${submissionFormat}`,
        targetLength !== 'auto' ? `Target length: ${targetLength}` : '',
        includeReferences ? 'Include a short References / Bibliography section at the end (use textbook/general placeholder cues so the student inserts real cited sources).' : '',
        effectiveMedium === 'hinglish'
          ? 'MEDIUM LOCK: Write ALL headings, body paragraphs, and bullets in natural Hinglish (Roman Hindi + English academic terms).'
          : effectiveMedium === 'hi'
            ? 'MEDIUM LOCK: Write ALL headings, body paragraphs, and bullets in Hindi (Devanagari script).'
            : '',
      ].filter(Boolean);
      const composedPrompt = [cleanPrompt, ...optionNotes].filter(Boolean).join('\n');
      const res = await fetch('/api/handwritten-studio/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: composedPrompt,
          rawText: cleanPrompt && rawText === SAMPLE_STARTER_TEXT ? '' : rawText,
          docType,
          subject,
          language: /[\u0900-\u097F]/.test(cleanPrompt || rawText) || effectiveMedium === 'hi' ? 'hi' : 'en',
          preserveFacts,
          attachment: pendingDocAttachment,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        title?: string;
        subject?: string;
        blocks?: DocumentBlock[];
        quota?: ImageQuotaStatus;
        error?: string;
      };
      if (json.quota && typeof json.quota.remaining === 'number') {
        onQuotaUpdate?.(json.quota);
      }
      if (!res.ok || !json.blocks?.length) {
        throw new Error(json.error || 'Could not generate handwritten document.');
      }
      if (json.title) setDocTitle(json.title);
      if (json.subject) setSubject(json.subject);
      setRawText(blocksToEditableText(json.blocks));
      setCurrentPageIdx(0);
      setMobilePane('preview');
      notify(`Generated ${json.blocks.length} structured sections — rendering pages…`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Generation failed. Try again.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleSaveProject = () => {
    const proj: SavedHandwrittenProject = {
      id: projectId,
      title: docTitle || 'Untitled Notes',
      subject: subject || 'General',
      docType,
      rawText,
      settings,
      pageCount: renderedPages.length || 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const next = saveProjectLocally(uid, proj);
    setSavedProjects(next);
    notify(
      hi
        ? 'प्रोजेक्ट सेव हो गया!'
        : `Saved "${proj.title}" (${proj.pageCount} ${proj.pageCount === 1 ? 'page' : 'pages'})`
    );
  };

  const handleOpenSavedProject = (p: SavedHandwrittenProject) => {
    setProjectId(p.id);
    setDocTitle(p.title);
    setSubject(p.subject);
    setDocType(p.docType);
    setRawText(p.rawText);
    setSettings({ ...DEFAULT_NOTEBOOK_SETTINGS, ...p.settings, inkColors: { ...DEFAULT_INK_COLORS, ...p.settings.inkColors } });
    setCurrentPageIdx(0);
    setSavedOpen(false);
    notify(`Loaded "${p.title}"`);
  };

  const handleDeleteSavedProject = (id: string) => {
    setSavedProjects(deleteProjectLocally(uid, id));
  };

  const handleDownloadPdf = () => {
    if (renderedPages.length === 0) {
      setStatusError('No rendered pages available to export yet.');
      return;
    }
    try {
      const { filename, pageCount } = exportNotebookToPdf(renderedPages, settings, docTitle);
      notify(`Downloaded ${filename} (${pageCount} pages)`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'PDF export failed.');
    }
  };

  const handlePrint = () => {
    if (renderedPages.length === 0) return;
    printNotebookPages(renderedPages, docTitle);
  };

  const activePage = renderedPages[currentPageIdx] ?? renderedPages[0] ?? null;
  const activeTpl = getTemplateById(settings.templateId);
  const activeFontLabel = settings.customFontFamily && customFont
    ? `${customFont.originalName} (Custom)`
    : settings.fontFamily;

  const studioTabs: { id: StudioTab; label: string; icon: typeof FileText; badge?: string }[] = [
    { id: 'content', label: hi ? 'लिखें व AI' : 'Write & AI', icon: FileText },
    { id: 'pages', label: hi ? 'पेज' : 'Pages', icon: LayoutTemplate, badge: String(NOTEBOOK_TEMPLATES.length) },
    { id: 'fonts', label: hi ? 'फ़ॉन्ट' : 'Fonts', icon: Type, badge: String(GOOGLE_HANDWRITING_FONTS.length) },
    { id: 'inks', label: hi ? 'स्याही' : 'Inks', icon: Palette, badge: String(INK_COLOR_PRESETS.length) },
    { id: 'layout', label: hi ? 'लेआउट' : 'Layout', icon: Sliders },
  ];

  return (
    <div className="flex flex-col h-screen min-w-0 flex-1 cloud-canvas-bg overflow-hidden">
      {/* Top Studio Header */}
      <header className="flex items-center justify-between gap-2 min-h-[64px] px-3 sm:px-5 border-b border-[#E4E7F5] dark:border-slate-800/80 bg-white/90 dark:bg-[#080D1A]/90 backdrop-blur-md shrink-0 flex-wrap py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo size={26} className="lg:hidden" />
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base text-slate-900 dark:text-white truncate flex items-center gap-1.5">
              <PenTool className="h-4 w-4 text-[#004AC6] dark:text-[#60A5FA] shrink-0" />
              <span className="truncate">
                {hi ? 'असाइनमेंट हस्तलिखित नोट्स बिल्डर' : 'Assignment Handwritten Notes Builder'}
              </span>
            </h1>
            <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {studentLevel} · {activeTpl.name} · {activeFontLabel} · {renderedPages.length} {renderedPages.length === 1 ? 'page' : 'pages'}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="hidden xl:flex">
            <ToolkitQuotaChip quota={quota} medium={effectiveMedium} compact />
          </div>
          <button
            type="button"
            onClick={() => setSavedOpen(true)}
            aria-label="Open saved projects"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50 transition-colors"
            title="Saved Projects"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{hi ? 'सेव किए गए' : 'Saved'}</span>
            {savedProjects.length > 0 && <span className="tabular-nums opacity-70">({savedProjects.length})</span>}
          </button>

          <button
            type="button"
            onClick={handleSaveProject}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50 transition-colors"
            aria-label="Save project"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{hi ? 'सेव करें' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={renderedPages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50 disabled:opacity-50 transition-colors"
            aria-label="Print notebook"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{hi ? 'प्रिंट' : 'Print'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={renderedPages.length === 0 || isRendering}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-50 text-white px-3 py-1.5 text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{hi ? 'PDF डाउनलोड' : 'Download PDF'}</span>
          </button>
        </div>
      </header>

      {/* Mobile pane toggle */}
      <div className="lg:hidden flex border-b border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0B1221] px-3 py-1.5 gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMobilePane('controls')}
          className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            mobilePane === 'controls'
              ? 'bg-[#004AC6] text-white'
              : 'bg-[#F0F4FF] dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          {hi ? 'एडिटर व टूल्स' : 'Editor & Tools'}
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            mobilePane === 'preview'
              ? 'bg-[#004AC6] text-white'
              : 'bg-[#F0F4FF] dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          {hi ? `प्रीव्यू (${renderedPages.length})` : `Preview (${renderedPages.length}p)`}
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Control Panel */}
        <section
          aria-label="Notebook controls"
          className={`${
            mobilePane === 'controls' ? 'flex' : 'hidden'
          } lg:flex flex-col w-full lg:w-[440px] xl:w-[480px] shrink-0 border-r border-[#E4E7F5] dark:border-slate-800/80 bg-[#FAF8FF] dark:bg-[#0B1221] min-h-0`}
        >
          {/* Section Tabs */}
          <div
            role="tablist"
            aria-label="Studio control panels"
            className="grid grid-cols-5 gap-1 p-2 border-b border-[#E4E7F5] dark:border-slate-800/80 bg-white dark:bg-[#0D1426] shrink-0"
          >
            {studioTabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 px-1 text-[10px] sm:text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-[#EBF2FF] text-[#004AC6] dark:bg-[#1D4ED8]/25 dark:text-[#93C5FD]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-[#F4F7FF] dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate max-w-full">
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Tab Body */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
            {statusError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="flex-1">{statusError}</span>
                <button
                  type="button"
                  onClick={() => setStatusError(null)}
                  aria-label="Dismiss error"
                  className="text-red-500 hover:text-red-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* WRITE & AI TAB */}
            {activeTab === 'content' && (
              <div className="space-y-4">
                {/* Quick create mode selector */}
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['notes', hi ? 'नए नोट्स' : 'New Notes'],
                      ['assignment', hi ? 'असाइनमेंट' : 'Assignment'],
                      ['qa', hi ? 'प्रश्न व उत्तर' : 'Q & Answers'],
                      ['project', hi ? 'कॉलेज प्रोजेक्ट' : 'College Project'],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleQuickCreateMode(m)}
                      className={`rounded-xl px-2.5 py-2 text-xs font-semibold border transition-colors text-left flex items-center gap-1.5 ${
                        docType === m
                          ? 'border-[#004AC6] bg-[#EFF5FF] text-[#004AC6] dark:bg-[#172546] dark:text-[#93C5FD]'
                          : 'border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-300 hover:border-[#004AC6]/40'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>

                {/* Title & Subject */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {hi ? 'शीर्षक' : 'Document Title'}
                    </span>
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#004AC6]/35"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {hi ? 'विषय' : 'Subject'}
                    </span>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#004AC6]/35"
                    />
                  </label>
                </div>

                {/* Assignment Options Card */}
                <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-[#F7FAFF] dark:bg-[#0D1526] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                      {hi ? 'असाइनमेंट विकल्प (Class 12–College/UG)' : 'Assignment Options (Class 12–College/UG)'}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">{studentLevel}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                        {hi ? 'लक्ष्य लंबाई' : 'Target words / pages'}
                      </span>
                      <select
                        value={targetLength}
                        onChange={(e) => setTargetLength(e.target.value)}
                        aria-label="Target length"
                        className="mt-0.5 w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0B1221] px-2.5 py-1.5 text-[11px] text-slate-800 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                      >
                        {TARGET_LENGTH_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>{opt.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                        {hi ? 'सबमिशन फ़ॉर्मेट' : 'Submission format'}
                      </span>
                      <select
                        value={submissionFormat}
                        onChange={(e) => setSubmissionFormat(e.target.value)}
                        aria-label="Submission format"
                        className="mt-0.5 w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0B1221] px-2.5 py-1.5 text-[11px] text-slate-800 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                      >
                        {SUBMISSION_FORMATS.map((fmt) => (
                          <option key={fmt} value={fmt}>{fmt}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeReferences}
                      onChange={(e) => setIncludeReferences(e.target.checked)}
                      className="accent-[#004AC6]"
                    />
                    <span>{hi ? 'संदर्भ / References अनुभाग शामिल करें' : 'Include References / Bibliography section'}</span>
                  </label>
                  <p className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 px-2.5 py-1.5 text-[10px] leading-snug text-amber-900 dark:text-amber-200">
                    {hi
                      ? 'शैक्षणिक ड्राफ्ट सूचना: यह एक AI अध्ययन ड्राफ्ट है। जमा करने से पहले तथ्यों की जाँच करें, सही स्रोत जोड़ें और अपने शब्दों में सुधारें।'
                      : 'AI study draft — review facts, cite real sources, and adapt in your own words before submission.'}
                  </p>
                </div>

                {/* AI Prompt Generator Card */}
                <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#60A5FA]" />
                      {hi ? 'AI से नोट्स / असाइनमेंट बनाएँ' : 'AI Document Generator'}
                    </span>
                    <ToolkitQuotaChip quota={quota} medium={effectiveMedium} compact />
                  </div>
                  <ToolkitLimitReachedBanner quota={quota} medium={effectiveMedium} />

                  <textarea
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    rows={2}
                    placeholder={
                      hi
                        ? 'जैसे: प्रकाश संश्लेषण पर 15 प्रश्न व उत्तर का असाइनमेंट बनाएँ।'
                        : 'e.g. Create an assignment on Photosynthesis with 15 questions and answers.'
                    }
                    className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF8FF] dark:bg-[#0B1221] p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#004AC6]/35 resize-none"
                  />

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preserveFacts}
                        onChange={(e) => setPreserveFacts(e.target.checked)}
                        className="accent-[#004AC6]"
                      />
                      <span>{hi ? 'तथ्य सुरक्षित रखें' : 'Preserve my facts'}</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => void handleGenerateWithAi()}
                      disabled={isGeneratingAi || isLimitReached}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-55 disabled:cursor-not-allowed text-white px-3.5 py-2 text-xs font-semibold transition-colors"
                    >
                      {isGeneratingAi ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Generating…</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{hi ? 'AI से बनाएँ' : 'Generate with AI'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {pendingDocAttachment && (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-[#EFF5FF] dark:bg-blue-950/40 px-2.5 py-1.5 text-[11px] text-[#004AC6] dark:text-[#93C5FD]">
                      <span className="truncate">Attached: {pendingDocAttachment.name}</span>
                      <button
                        type="button"
                        onClick={() => setPendingDocAttachment(null)}
                        aria-label="Remove attached PDF"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Upload & Sample Buttons */}
                <div className="flex flex-wrap gap-1.5">
                  <input
                    ref={docUploadRef}
                    type="file"
                    accept=".txt,.md,.docx,.pdf"
                    onChange={(e) => void handleDocumentUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => docUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#004AC6]" />
                    <span>Upload TXT / DOCX / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDocTitle('Photosynthesis — Complete Notes');
                      setSubject('Biology');
                      setRawText(SAMPLE_STARTER_TEXT);
                      setSettings((p) => ({ ...p, fontFamily: 'Caveat', customFontFamily: null }));
                    }}
                    className="rounded-lg bg-[#F0F4FF] dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-[#E1EBFF]"
                  >
                    English Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDocTitle('प्रकाश संश्लेषण — नोट्स');
                      setSubject('जीव विज्ञान');
                      setRawText(SAMPLE_HINDI_TEXT);
                      setSettings((p) => ({ ...p, fontFamily: 'Kalam', customFontFamily: null }));
                    }}
                    className="rounded-lg bg-[#F0F4FF] dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-[#E1EBFF]"
                  >
                    हिंदी Sample
                  </button>
                </div>

                {/* Formatting Toolbar */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1 rounded-t-xl border border-b-0 border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] p-1.5">
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('**', '**', 'bold text')}
                      aria-label="Bold"
                      title="Bold (**text**)"
                      className="p-1.5 rounded-lg hover:bg-[#EFF4FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('*', '*', 'italic text')}
                      aria-label="Italic"
                      title="Italic (*text*)"
                      className="p-1.5 rounded-lg hover:bg-[#EFF4FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('__', '__', 'underlined')}
                      aria-label="Underline"
                      title="Underline (__text__)"
                      className="p-1.5 rounded-lg hover:bg-[#EFF4FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <Underline className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('==', '==', 'highlighted')}
                      aria-label="Highlight"
                      title="Highlight (==text==)"
                      className="p-1.5 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-300"
                    >
                      <Highlighter className="h-3.5 w-3.5" />
                    </button>
                    <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('\n# ', '\n', 'Heading')}
                      className="px-1.5 py-1 rounded text-[11px] font-bold hover:bg-[#EFF4FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      H1
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('\n## ', '\n', 'Chapter 1: Title')}
                      className="px-1.5 py-1 rounded text-[11px] font-bold hover:bg-[#EFF4FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      Ch
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('\nQ1. ', '\nAns: ', 'Write question here?')}
                      className="px-1.5 py-1 rounded text-[11px] font-semibold hover:bg-[#EFF4FF] dark:hover:bg-slate-700 text-[#004AC6] dark:text-[#93C5FD]"
                    >
                      Q&amp;A
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('\nFormula: ', '\n', 'E = mc²')}
                      className="px-1.5 py-1 rounded text-[11px] font-semibold hover:bg-[#EFF4FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      Formula
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEditorWrap('\nNote: ', '\n', 'Key takeaway')}
                      className="px-1.5 py-1 rounded text-[11px] font-semibold hover:bg-[#EFF4FF] dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      Note
                    </button>
                  </div>

                  <textarea
                    ref={editorRef}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    rows={12}
                    aria-label="Handwritten notes content editor"
                    placeholder="Write or paste your complete notes, assignment, questions & answers..."
                    className="w-full rounded-b-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-[#004AC6]/35"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{rawText.trim().split(/\s+/).filter(Boolean).length} words</span>
                    <span>
                      {parsedBlocks.length} blocks → {renderedPages.length}{' '}
                      {renderedPages.length === 1 ? 'page' : 'pages'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 50 NOTEBOOK PAGE TEMPLATES TAB */}
            {activeTab === 'pages' && (
              <TemplateGalleryPanel
                selectedTemplateId={settings.templateId}
                onSelectTemplate={handleSelectTemplate}
                language={language}
              />
            )}

            {/* 157+ HANDWRITING FONTS TAB */}
            {activeTab === 'fonts' && (
              <FontManagerPanel
                uid={uid}
                selectedFontFamily={settings.fontFamily}
                customFont={customFont}
                usingCustomFont={Boolean(settings.customFontFamily)}
                onSelectGoogleFont={(fam) => updateSettings({ fontFamily: fam, customFontFamily: null })}
                onCustomFontChange={(font, useNow) => {
                  setCustomFont(font);
                  if (font && useNow) {
                    updateSettings({ customFontFamily: font.familyName });
                  } else if (!font) {
                    updateSettings({ customFontFamily: null });
                  }
                }}
                language={language}
              />
            )}

            {/* 22+ INKS & 8 INDEPENDENT ROLES TAB */}
            {activeTab === 'inks' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {hi ? '8 अलग-अलग स्याही भूमिकाएँ' : '8 Independent Ink Roles'}
                  </p>
                  <button
                    type="button"
                    onClick={() => updateSettings({ inkColors: { ...DEFAULT_INK_COLORS } })}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#004AC6] dark:text-[#93C5FD] hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                </div>

                {/* Role selector cards */}
                <div className="grid grid-cols-2 gap-1.5">
                  {INK_ROLE_LABELS.map((role) => {
                    const active = selectedInkRole === role.key;
                    const colorHex = settings.inkColors[role.key];
                    return (
                      <button
                        key={role.key}
                        type="button"
                        onClick={() => setSelectedInkRole(role.key)}
                        aria-pressed={active}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-left transition-all ${
                          active
                            ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#172546]'
                            : 'border-[#E4E7F5] dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-[#004AC6]/40'
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: colorHex }}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                            {role.label}
                          </div>
                          <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                            {colorHex.toUpperCase()}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* 22 Swatches for currently selected role */}
                <div className="rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Pick color for <strong>{INK_ROLE_LABELS.find((r) => r.key === selectedInkRole)?.label}</strong>
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <span>Custom</span>
                      <input
                        type="color"
                        value={settings.inkColors[selectedInkRole]}
                        onChange={(e) => handleSetInkColor(selectedInkRole, e.target.value)}
                        aria-label="Custom ink color picker"
                        className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-6 sm:grid-cols-6 gap-2">
                    {INK_COLOR_PRESETS.map((preset) => {
                      const active = settings.inkColors[selectedInkRole].toLowerCase() === preset.hex.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSetInkColor(selectedInkRole, preset.hex)}
                          title={`${preset.name} (${preset.hex})`}
                          aria-label={`Set ${selectedInkRole} ink to ${preset.name}`}
                          className={`flex flex-col items-center gap-1 rounded-lg p-1 transition-all ${
                            active ? 'ring-2 ring-[#004AC6] bg-[#EFF5FF] dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <span
                            className="h-6 w-6 rounded-full border border-black/15"
                            style={{ backgroundColor: preset.hex }}
                          />
                          <span className="text-[9px] leading-tight text-slate-600 dark:text-slate-400 text-center line-clamp-1">
                            {preset.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* LAYOUT & PAPER CUSTOMIZATION TAB */}
            {activeTab === 'layout' && (
              <div className="space-y-4">
                {/* Paper size & orientation */}
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Paper Size</span>
                    <select
                      value={settings.paperSize}
                      onChange={(e) => updateSettings({ paperSize: e.target.value as PaperSizeId })}
                      aria-label="Paper size"
                      className="mt-1 w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {(Object.keys(PAPER_SIZES_MM) as Array<Exclude<PaperSizeId, 'Custom'>>).map((sz) => (
                        <option key={sz} value={sz}>{PAPER_SIZES_MM[sz].label}</option>
                      ))}
                      <option value="Custom">Custom Size (mm)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Orientation</span>
                    <select
                      value={settings.orientation}
                      onChange={(e) => updateSettings({ orientation: e.target.value as PageOrientation })}
                      aria-label="Page orientation"
                      className="mt-1 w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </label>
                </div>

                {settings.paperSize === 'Custom' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">Width (mm)</span>
                      <input
                        type="number"
                        min={80}
                        max={450}
                        value={settings.customWidthMm}
                        onChange={(e) => updateSettings({ customWidthMm: Number(e.target.value) })}
                        className="mt-1 w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-2.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">Height (mm)</span>
                      <input
                        type="number"
                        min={80}
                        max={600}
                        value={settings.customHeightMm}
                        onChange={(e) => updateSettings({ customHeightMm: Number(e.target.value) })}
                        className="mt-1 w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-2.5 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                )}

                {/* Typography Sliders */}
                <div className="rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">Weight</span>
                      <select
                        value={settings.fontWeight}
                        onChange={(e) => updateSettings({ fontWeight: Number(e.target.value) as FontWeightChoice })}
                        className="mt-1 w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-2 py-1.5 text-xs"
                      >
                        <option value={400}>Regular (400)</option>
                        <option value={500}>Medium (500)</option>
                        <option value={600}>Semi Bold (600)</option>
                        <option value={700}>Bold (700)</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">Binding Side</span>
                      <select
                        value={settings.bindingSide}
                        onChange={(e) => updateSettings({ bindingSide: e.target.value as BindingSide })}
                        className="mt-1 w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1426] px-2 py-1.5 text-xs"
                      >
                        <option value="left">Left Binding</option>
                        <option value="right">Right Binding</option>
                        <option value="none">No Shadow</option>
                      </select>
                    </label>
                  </div>

                  <SliderField label="Writing Size" value={settings.fontSizePx} min={16} max={42} suffix="px" onChange={(v) => updateSettings({ fontSizePx: v })} />
                  <SliderField label="Line Spacing" value={settings.lineSpacing} min={1.15} max={2.1} step={0.05} onChange={(v) => updateSettings({ lineSpacing: v })} />
                  <SliderField label="Paragraph Gap" value={settings.paragraphSpacingPx} min={4} max={36} suffix="px" onChange={(v) => updateSettings({ paragraphSpacingPx: v })} />
                  <SliderField label="Letter Spacing" value={settings.charSpacingPx} min={-1} max={5} step={0.25} suffix="px" onChange={(v) => updateSettings({ charSpacingPx: v })} />
                  <SliderField label="Left Margin" value={settings.marginLeftPx} min={48} max={200} suffix="px" onChange={(v) => updateSettings({ marginLeftPx: v })} />
                  <SliderField label="Natural Variation" value={settings.handwritingJitter} min={0} max={1} step={0.05} onChange={(v) => updateSettings({ handwritingJitter: v })} />
                </div>

                {/* Custom Paper Color & Toggles */}
                <div className="rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-200">Custom Paper Color</span>
                    <div className="flex items-center gap-2">
                      {settings.customPaperBg && (
                        <button
                          type="button"
                          onClick={() => updateSettings({ customPaperBg: null })}
                          className="text-[10px] text-[#004AC6] hover:underline"
                        >
                          Default
                        </button>
                      )}
                      <input
                        type="color"
                        value={settings.customPaperBg || activeTpl.paperBg}
                        onChange={(e) => updateSettings({ customPaperBg: e.target.value })}
                        aria-label="Custom paper background color"
                        className="h-6 w-8 rounded border border-slate-300 bg-transparent cursor-pointer"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-200">Custom Line Color</span>
                    <input
                      type="color"
                      value={settings.customRuleColor || '#6098E8'}
                      onChange={(e) => updateSettings({ customRuleColor: e.target.value })}
                      aria-label="Custom rule line color"
                      className="h-6 w-8 rounded border border-slate-300 bg-transparent cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-700 dark:text-slate-200">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={settings.showSpiral} onChange={(e) => updateSettings({ showSpiral: e.target.checked })} className="accent-[#004AC6]" />
                      <span>Spiral Binding</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={settings.showPageNumbers} onChange={(e) => updateSettings({ showPageNumbers: e.target.checked })} className="accent-[#004AC6]" />
                      <span>Page Numbers</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={settings.showSubjectHeader} onChange={(e) => updateSettings({ showSubjectHeader: e.target.checked })} className="accent-[#004AC6]" />
                      <span>Subject Header</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={settings.underlineHeadings} onChange={(e) => updateSettings({ underlineHeadings: e.target.checked })} className="accent-[#004AC6]" />
                      <span>Underline Titles</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={settings.italicDefault} onChange={(e) => updateSettings({ italicDefault: e.target.checked })} className="accent-[#004AC6]" />
                      <span>Slanted / Italic</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Live Multi-Page Preview Stage */}
        <section
          aria-label="Live notebook preview"
          className={`${
            mobilePane === 'preview' ? 'flex' : 'hidden'
          } lg:flex flex-1 min-w-0 flex-col bg-[#E8EEF8] dark:bg-[#060A14] min-h-0`}
        >
          {/* Preview Toolbar */}
          <div className="flex items-center justify-between gap-2 px-3 sm:px-4 h-12 border-b border-[#DCE2F3] dark:border-slate-800/80 bg-white/80 dark:bg-[#0B1221]/85 backdrop-blur shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPageIdx((i) => Math.max(0, i - 1))}
                disabled={currentPageIdx === 0 || renderedPages.length === 0}
                aria-label="Previous page"
                className="p-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span
                data-testid="page-indicator"
                className="text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100 px-1.5 whitespace-nowrap"
              >
                {renderedPages.length > 0 ? `Page ${currentPageIdx + 1} / ${renderedPages.length}` : '0 pages'}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPageIdx((i) => Math.min(renderedPages.length - 1, i + 1))}
                disabled={currentPageIdx >= renderedPages.length - 1 || renderedPages.length === 0}
                aria-label="Next page"
                className="p-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {isRendering && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#004AC6] dark:text-[#93C5FD] mr-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span className="hidden sm:inline">Rendering…</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.12).toFixed(2)))}
                aria-label="Zoom out"
                className="p-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30]"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="hidden sm:inline text-[11px] tabular-nums text-slate-600 dark:text-slate-300 w-9 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.12).toFixed(2)))}
                aria-label="Zoom in"
                className="p-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30]"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowAllGrid((v) => !v)}
                aria-pressed={showAllGrid}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-colors ${
                  showAllGrid
                    ? 'border-[#004AC6] bg-[#004AC6] text-white'
                    : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] text-slate-700 dark:text-slate-200'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{showAllGrid ? 'Single' : 'All Pages'}</span>
              </button>
            </div>
          </div>

          {/* Canvas Preview Viewport */}
          <div className="flex-1 overflow-auto p-4 sm:p-6">
            {showAllGrid ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 max-w-5xl mx-auto">
                {renderedPages.map((p, idx) => (
                  <button
                    key={p.pageNumber}
                    type="button"
                    onClick={() => {
                      setCurrentPageIdx(idx);
                      setShowAllGrid(false);
                    }}
                    className={`flex flex-col items-center rounded-xl border p-2 transition-all bg-white dark:bg-[#0F172A] shadow-sm ${
                      idx === currentPageIdx ? 'border-[#004AC6] ring-2 ring-[#004AC6]/25' : 'border-[#DCE2F3] dark:border-slate-800 hover:border-[#004AC6]/50'
                    }`}
                  >
                    <img
                      src={p.dataUrl}
                      alt={`Notebook page ${p.pageNumber}`}
                      className="w-full h-auto rounded-lg shadow-sm"
                    />
                    <span className="mt-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Page {p.pageNumber} of {p.totalPages}
                    </span>
                  </button>
                ))}
              </div>
            ) : activePage ? (
              <div className="flex justify-center">
                <div
                  style={{ width: `${Math.round(760 * zoom)}px`, maxWidth: '100%' }}
                  className="rounded-xl shadow-2xl shadow-slate-900/20 overflow-hidden bg-white transition-[width] duration-150"
                >
                  <img
                    data-testid="active-notebook-page-img"
                    src={activePage.dataUrl}
                    alt={`Handwritten notebook page ${activePage.pageNumber} of ${activePage.totalPages}`}
                    className="block w-full h-auto"
                  />
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                {isRendering ? 'Rendering your handwritten notebook…' : 'Type or generate content to preview your notebook.'}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Saved Projects Slide-Over Modal */}
      {savedOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Saved Handwritten Projects"
            className="w-full max-w-lg rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E4E7F5] dark:border-slate-800">
              <h2 className="font-display text-sm text-slate-900 dark:text-white">
                {hi ? 'सेव किए गए नोटबुक प्रोजेक्ट' : 'Saved Handwritten Projects'}
              </h2>
              <button
                type="button"
                onClick={() => setSavedOpen(false)}
                aria-label="Close saved projects"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-3 space-y-2">
              {savedProjects.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No saved projects yet. Click Save in the top toolbar to keep any notebook here.
                </p>
              ) : (
                savedProjects.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#FAF8FF] dark:bg-[#131C30] p-3"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenSavedProject(p)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {p.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {p.subject} · {p.pageCount} pages · {p.docType}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedProject(p.id)}
                      aria-label={`Delete project ${p.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 px-4 py-2 text-xs font-medium shadow-xl"
        >
          {toast}
        </div>
      )}

      <footer className="no-print shrink-0 border-t border-[#E4E7F5] dark:border-slate-800/80 bg-white/90 dark:bg-[#080D1A]/90 px-4 py-1.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
        {getStudyAidDisclaimer(effectiveMedium)}
      </footer>
    </div>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#004AC6]"
      />
    </label>
  );
}
