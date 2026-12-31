import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  FileUp,
  FolderOpen,
  Info,
  Loader2,
  Menu,
  MessageSquareText,
  PenTool,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { FlashcardDeck, Language } from '../../types';
import { extractTextFromDocx, type DocModeType } from '../../utils/documentBlocks';
import { getAuthHeaders } from '../../utils/apiAuth';
import { downloadAsDocx } from '../../utils/docxExport';
import type { StudentLevel, StudyMedium } from '../../utils/studyScope';
import { YouTubeLectureConverter } from './YouTubeLectureConverter';
import { exportStudyMaterialToPdf } from '../../utils/pdfExport';
import {
  buildTimestampJumpUrl,
  buildVideoCacheKey,
  DEFAULT_VIDEO_EDU_SETTINGS,
  detectBasicScriptLanguage,
  estimateTranscriptDurationSec,
  formatTimestamp,
  parseTranscriptText,
  type GeneratedMcqItem,
  type GeneratedStickyCard,
  type ParsedVideoUrl,
  type TranscriptSegment,
  type VideoAnalysisResult,
} from '../../utils/videoParser';
import {
  formatOutputExportText,
  getDefaultOutputConfig,
  STUDY_CATEGORIES,
  STUDY_LANGUAGES,
  STUDY_MATERIAL_MAP,
  STUDY_MATERIALS,
  type OutputConfigState,
  type StructuredLectureAnalysis,
  type StudyCategoryId,
  type StudyGeneratedOutput,
  type StudyLanguage,
  type StudyMaterialId,
  type TopicModeInput,
} from '../../utils/studyCatalog';
import {
  deleteLectureProject,
  loadSavedLectures,
  saveLectureProject,
  type SavedLectureProject,
} from '../../utils/videoStorage';
import { BrandLogo } from '../BrandLogo';
import { MarkdownRenderer } from '../MarkdownRenderer';
import { VideoStickyNotesBoard } from './VideoStickyNotesBoard';
import { VideoQuizPlayer } from './VideoQuizPlayer';
import { VideoMindMapView } from './VideoMindMapView';
import { VisualDiagramView } from './VisualDiagramView';
import { HandwrittenNotesPreview } from './HandwrittenNotesPreview';
import { QuestionPaperView } from './QuestionPaperView';
import { OutputSettingsPanel } from './OutputSettingsPanel';
import { FlashcardsFlipViewer } from './FlashcardsFlipViewer';
import { PaginatedMarkdownView } from './PaginatedMarkdownView';
import { GenerationProgressPanel, type GenerationItemStatus } from './GenerationProgressPanel';

type OutputStatus = GenerationItemStatus;

interface LectureCapabilities {
  maxMediaBytes: number;
  maxMediaMB: number;
  maxTranscriptBytes: number;
  maxTranscriptMB: number;
  maxLectureDurationHours: number;
  supportedTranscriptExtensions: string[];
  supportedVideoMimeTypes: string[];
  supportedAudioMimeTypes: string[];
  note: string;
}

interface ExplainMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export interface HandwrittenLaunchPayload {
  title: string;
  subject: string;
  mode: DocModeType;
  text: string;
}

interface VideoStudioViewProps {
  language: Language;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  uid: string | null;
  onOpenMobileSidebar: () => void;
  onOpenInHandwrittenStudio: (payload: HandwrittenLaunchPayload) => void;
}

const DEFAULT_CAPABILITIES: LectureCapabilities = {
  maxMediaBytes: 8 * 1024 * 1024,
  maxMediaMB: 8,
  maxTranscriptBytes: 4 * 1024 * 1024,
  maxTranscriptMB: 4,
  maxLectureDurationHours: 24,
  supportedTranscriptExtensions: ['.txt', '.srt', '.vtt', '.md', '.docx'],
  supportedVideoMimeTypes: ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'],
  supportedAudioMimeTypes: ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/x-m4a', 'audio/aac'],
  note: 'Direct inline audio/video uploads are limited to 8 MB. For longer lectures up to 24 hours, upload or paste a transcript.',
};

const HANDWRITTEN_EXPORTABLE = new Set<StudyMaterialId>([
  'handwritten-style-notes',
  'short-notes',
  'detailed-notes',
  'chapter-notes',
  'topic-wise-notes',
  'revision-notes',
  'easy-language-notes',
  'exam-oriented-notes',
  'important-points',
  'summary-notes',
  'formula-sheets',
  'important-definitions',
  'key-terms',
  'short-answer-questions',
  'long-answer-questions',
  'important-exam-questions',
  'answers-with-explanations',
  'lecture-summary',
  'simple-explanation',
]);

const DEFAULT_SELECTED: StudyMaterialId[] = [
  'short-notes',
  'sticky-notes',
  'mind-maps',
  'mcqs',
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const i = s.indexOf(',');
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function toLegacyVideoAnalysis(a: StructuredLectureAnalysis): VideoAnalysisResult {
  return {
    videoKey: a.videoKey,
    title: a.title,
    channelName: a.channelName,
    sourceUrl: a.sourceUrl,
    platform: (a.platform as ParsedVideoUrl['platform']) || 'uploaded-file',
    videoId: a.videoId,
    durationSec: a.durationSec,
    detectedLanguage: a.detectedLanguage,
    transcriptStatus: a.transcriptStatus,
    overview: a.overview,
    chapters: a.chapters.map((c) => ({
      index: c.index,
      title: c.title,
      startSec: c.startSec,
      timestampLabel: c.timestampLabel || formatTimestamp(c.startSec),
      summary: c.summary,
    })),
    definitions: a.definitions,
    explanations: a.explanations,
    formulas: a.formulas,
    examples: a.examples,
    importantMoments: a.importantMoments,
    missingSectionsNote: a.missingSectionsNote,
    analyzedAt: a.analyzedAt,
  };
}

export function VideoStudioView({
  language,
  medium,
  studentLevel = 'Class 9–10',
  uid,
  onOpenMobileSidebar,
  onOpenInHandwrittenStudio,
}: VideoStudioViewProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';

  const [capabilities, setCapabilities] = useState<LectureCapabilities>(DEFAULT_CAPABILITIES);
  const [studioMode, setStudioMode] = useState<'converter' | 'full'>('converter');
  const [sourceMode, setSourceMode] = useState<'lecture' | 'topic'>('lecture');
  const [projectId, setProjectId] = useState<string>(() => `lec_${Date.now().toString(36)}`);

  // Lecture Mode state (transcript & uploaded media)
  const [titleOverride, setTitleOverride] = useState('');
  const [channelName, setChannelName] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const [detectedLang, setDetectedLang] = useState('Unknown');
  const [activePlatform, setActivePlatform] = useState<ParsedVideoUrl['platform']>('uploaded-file');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [transcriptStatus, setTranscriptStatus] = useState<'idle' | 'available' | 'manual' | 'missing' | 'restricted'>('idle');
  const [transcriptMessage, setTranscriptMessage] = useState('');
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [showManualTranscript, setShowManualTranscript] = useState(true);
  const [manualTranscriptDraft, setManualTranscriptDraft] = useState('');
  const [transcriptSearch, setTranscriptSearch] = useState('');

  // Topic Mode state (no YouTube link required!)
  const [topicInput, setTopicInput] = useState<TopicModeInput>({
    subject: '',
    studentClass: 'Class 10',
    chapter: '',
    topic: '',
    board: '',
    language: hi ? 'Hindi' : 'English',
  });

  // Progress / Status
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Analysis state
  const [analysis, setAnalysis] = useState<StructuredLectureAnalysis | null>(null);
  const [analysisTab, setAnalysisTab] = useState<'overview' | 'definitions' | 'concepts' | 'formulas' | 'examples' | 'dates' | 'exam' | 'chapters'>('overview');

  // 42-option selection & dynamic settings state
  const [categoryFilter, setCategoryFilter] = useState<'all' | StudyCategoryId>('all');
  const [optionSearch, setOptionSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<StudyMaterialId[]>(DEFAULT_SELECTED);
  const [configs, setConfigs] = useState<Partial<Record<StudyMaterialId, OutputConfigState>>>(() => {
    const initial: Partial<Record<StudyMaterialId, OutputConfigState>> = {};
    for (const id of DEFAULT_SELECTED) {
      initial[id] = getDefaultOutputConfig(id, 'English');
    }
    return initial;
  });

  // Generation & Results Workspace state
  const [outputs, setOutputs] = useState<Partial<Record<StudyMaterialId, StudyGeneratedOutput>>>({});
  const [outputStatuses, setOutputStatuses] = useState<Partial<Record<StudyMaterialId, OutputStatus>>>({});
  const [outputErrors, setOutputErrors] = useState<Partial<Record<StudyMaterialId, string>>>({});
  const [lastBatchIds, setLastBatchIds] = useState<StudyMaterialId[]>([]);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [activeOutputId, setActiveOutputId] = useState<StudyMaterialId>('short-notes');
  const [editingOutput, setEditingOutput] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Explain This Lecture Q&A state
  const [showExplainPanel, setShowExplainPanel] = useState(false);
  const [explainMessages, setExplainMessages] = useState<ExplainMessage[]>([]);
  const [explainInput, setExplainInput] = useState('');
  const [isExplaining, setIsExplaining] = useState(false);

  // Saved Library Drawer
  const [savedOpen, setSavedOpen] = useState(false);
  const [savedLectures, setSavedLectures] = useState<SavedLectureProject[]>(() => loadSavedLectures(uid));

  const transcriptFileRef = useRef<HTMLInputElement | null>(null);
  const mediaFileRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  // Load real backend limits & formats dynamically
  useEffect(() => {
    let active = true;
    fetch('/api/lecture/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && typeof data.maxMediaMB === 'number') {
          setCapabilities(data as LectureCapabilities);
        }
      })
      .catch(() => {
        // Keep safe defaults
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setSavedLectures(loadSavedLectures(uid));
  }, [uid]);

  // Keep output config initialized for any newly selected option
  const toggleOption = useCallback((id: StudyMaterialId) => {
    const meta = STUDY_MATERIAL_MAP.get(id);
    if (!meta) return;
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      setConfigs((cfgPrev) =>
        cfgPrev[id] ? cfgPrev : { ...cfgPrev, [id]: getDefaultOutputConfig(id, sourceMode === 'topic' ? topicInput.language : hi ? 'Hindi' : 'English') }
      );
      return [...prev, id];
    });
  }, [sourceMode, topicInput.language, hi]);

  const updateConfig = useCallback((id: StudyMaterialId, patch: Partial<OutputConfigState>) => {
    setConfigs((prev) => {
      const base = prev[id] ?? getDefaultOutputConfig(id);
      return { ...prev, [id]: { ...base, ...patch } };
    });
  }, []);

  const filteredMaterials = useMemo(() => {
    const q = optionSearch.trim().toLowerCase();
    return STUDY_MATERIALS.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.label.toLowerCase().includes(q) ||
        m.labelHi.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, optionSearch]);

  const handleClear = () => {
    setProjectId(`lec_${Date.now().toString(36)}`);
    setTitleOverride('');
    setChannelName('');
    setThumbnailUrl(null);
    setDurationSec(null);
    setDetectedLang('Unknown');
    setActiveVideoId(null);
    setSourceUrl('');
    setTranscriptStatus('idle');
    setTranscriptMessage('');
    setSegments([]);
    setManualTranscriptDraft('');
    setShowManualTranscript(true);
    setAnalysis(null);
    setOutputs({});
    setOutputStatuses({});
    setOutputErrors({});
    setLastBatchIds([]);
    setExplainMessages([]);
    setErrorMsg(null);
    setEditingOutput(false);
  };

  const runAnalysisFromSegments = useCallback(
    async (opts: {
      title: string;
      channel: string;
      platform: ParsedVideoUrl['platform'];
      videoId: string | null;
      url: string;
      duration: number | null;
      status: 'available' | 'manual' | 'missing' | 'restricted';
      segs: TranscriptSegment[];
    }) => {
      setProgressPct(78);
      setProgressLabel(
        hi
          ? 'व्याख्यान की संरचना, परिभाषाएँ व अध्याय निकाले जा रहे हैं…'
          : 'Analyzing chapters, definitions, concepts, formulas & exam points…'
      );
      const headers = await getAuthHeaders();
      const joined = opts.segs.map((s) => s.text).join(' ');
      const videoKey = buildVideoCacheKey(opts.platform, opts.videoId, joined);

      const res = await fetch('/api/lecture/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          videoKey,
          title: opts.title,
          channelName: opts.channel,
          sourceUrl: opts.url,
          platform: opts.platform,
          videoId: opts.videoId,
          durationSec: opts.duration,
          transcriptStatus: opts.status,
          segments: opts.segs,
          settings: { language: hi ? 'Hindi' : 'English' },
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        analysis?: StructuredLectureAnalysis;
        error?: string;
        cached?: boolean;
      };
      if (!res.ok || !json.analysis) {
        throw new Error(json.error || 'Could not analyze the lecture transcript.');
      }
      setAnalysis(json.analysis);
      setDetectedLang(json.analysis.detectedLanguage || detectBasicScriptLanguage(joined));
      setAnalysisTab('overview');
      notify(
        json.cached
          ? hi
            ? 'कैश से विश्लेषण तुरंत लोड हुआ।'
            : 'Loaded cached lecture analysis.'
          : hi
            ? 'लेक्चर विश्लेषण पूरा! अब नीचे सामग्री चुनकर Generate दबाएँ।'
            : 'Lecture analysis complete! Choose your study materials below.'
      );
      return json.analysis;
    },
    [hi, notify]
  );



  const handleAnalyzeManualTranscript = async () => {
    const raw = manualTranscriptDraft.trim();
    if (!raw || raw.length < 25) {
      setErrorMsg(hi ? 'कृपया कम से कम 25 अक्षरों की ट्रांसक्रिप्ट पेस्ट या अपलोड करें।' : 'Please paste or upload at least 25 characters of lecture transcript.');
      return;
    }
    setErrorMsg(null);
    const parsedSegs = parseTranscriptText(raw);
    if (parsedSegs.length === 0) {
      setErrorMsg(hi ? 'ट्रांसक्रिप्ट पढ़ा नहीं जा सका।' : 'Could not parse transcript text.');
      return;
    }

    setIsBusy(true);
    try {
      const cleanTitle = titleOverride.trim() || (hi ? 'अपलोडेड लेक्चर' : 'Uploaded Lecture Notes');
      const estDur = durationSec ?? estimateTranscriptDurationSec(parsedSegs);
      setSegments(parsedSegs);
      setDurationSec(estDur);
      setTranscriptStatus('manual');
      setTranscriptMessage(
        hi
          ? `आपकी ट्रांसक्रिप्ट से ${parsedSegs.length} सेगमेंट लोड किए गए।`
          : `Loaded ${parsedSegs.length} transcript segments.`
      );
      setDetectedLang(detectBasicScriptLanguage(raw));
      if (!sourceUrl) {
        setActivePlatform('uploaded-file');
        setChannelName((prev) => prev || 'Uploaded Transcript');
      }
      await runAnalysisFromSegments({
        title: cleanTitle,
        channel: channelName || 'Uploaded Transcript',
        platform: sourceUrl ? activePlatform : 'uploaded-file',
        videoId: activeVideoId,
        url: sourceUrl,
        duration: estDur,
        status: 'manual',
        segs: parsedSegs,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setIsBusy(false);
      setProgressLabel(null);
      setProgressPct(0);
    }
  };

  const handleTranscriptFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const isDocx = /\.docx$/i.test(file.name);
      const text = isDocx ? await extractTextFromDocx(await file.arrayBuffer()) : await file.text();
      if (!text.trim()) {
        setErrorMsg('The selected file appears to be empty.');
        return;
      }
      setManualTranscriptDraft(text);
      if (!titleOverride.trim()) {
        setTitleOverride(file.name.replace(/\.(txt|srt|vtt|md|docx)$/i, ''));
      }
      setShowManualTranscript(true);
      notify(hi ? `${file.name} लोड हुई — अब Analyze Transcript दबाएँ।` : `Loaded ${file.name} — click Analyze Transcript to continue.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read the selected transcript file.');
    }
  };

  const handleMediaFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > capabilities.maxMediaBytes) {
      setErrorMsg(
        hi
          ? `सीधी ऑडियो/वीडियो अपलोड सीमा ${capabilities.maxMediaMB} MB है। बड़े लेक्चर के लिए ट्रांसक्रिप्ट (.txt/.srt/.vtt/.docx) अपलोड करें।`
          : `Direct audio/video upload limit is ${capabilities.maxMediaMB} MB. For longer lectures (up to ${capabilities.maxLectureDurationHours}h), please upload a transcript (.txt, .srt, .vtt, .md, .docx).`
      );
      setShowManualTranscript(true);
      return;
    }

    setErrorMsg(null);
    setIsBusy(true);
    setProgressPct(40);
    setProgressLabel(hi ? 'ऑडियो/वीडियो से ट्रांसक्रिप्ट निकाली जा रही है…' : 'Transcribing uploaded audio/video file…');

    try {
      const base64 = await fileToBase64(file);
      const headers = await getAuthHeaders();
      const res = await fetch('/api/lecture/analyze-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'video/mp4',
          base64,
          language: hi ? 'Hindi' : 'English',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        title?: string;
        segments?: TranscriptSegment[];
        durationSec?: number | null;
        error?: string;
      };
      if (!res.ok || !json.segments || json.segments.length === 0) {
        throw new Error(json.error || 'Could not extract speech from this file.');
      }

      const clipTitle = json.title || file.name.replace(/\.[^.]+$/, '');
      setProjectId(`lec_${Date.now().toString(36)}`);
      setActivePlatform('uploaded-file');
      setActiveVideoId(null);
      setSourceUrl('');
      setTitleOverride(clipTitle);
      setChannelName('Uploaded Media');
      setDurationSec(json.durationSec ?? null);
      setSegments(json.segments);
      setTranscriptStatus('manual');
      setTranscriptMessage(`Auto-transcribed ${json.segments.length} segments from ${file.name}.`);

      await runAnalysisFromSegments({
        title: clipTitle,
        channel: 'Uploaded Media',
        platform: 'uploaded-file',
        videoId: null,
        url: '',
        duration: json.durationSec ?? null,
        status: 'manual',
        segs: json.segments,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Media file processing failed.');
      setShowManualTranscript(true);
    } finally {
      setIsBusy(false);
      setProgressLabel(null);
      setProgressPct(0);
    }
  };

  const generateSingle = useCallback(
    async (
      id: StudyMaterialId,
      overrides?: { analysis?: StructuredLectureAnalysis | null; segments?: TranscriptSegment[] }
    ): Promise<StudyGeneratedOutput | null> => {
      const cfg =
        configs[id] ??
        getDefaultOutputConfig(id, sourceMode === 'topic' ? topicInput.language : 'English');
      const useAnalysis = overrides?.analysis !== undefined ? overrides.analysis : analysis;
      const useSegments = overrides?.segments !== undefined ? overrides.segments : segments;

      setOutputStatuses((prev) => ({ ...prev, [id]: 'generating' }));
      setOutputErrors((prev) => ({ ...prev, [id]: undefined }));

      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/lecture/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            outputId: id,
            sourceMode,
            analysis: sourceMode === 'lecture' ? useAnalysis : undefined,
            segments: sourceMode === 'lecture' ? useSegments : [],
            topicInput: sourceMode === 'topic' ? topicInput : undefined,
            config: cfg,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          output?: StudyGeneratedOutput;
          error?: string;
        };
        if (!res.ok || !json.output) {
          throw new Error(json.error || `Request failed (${res.status}). Please retry.`);
        }
        // Strict sanity check: never mark empty outputs as done
        const o = json.output;
        const hasRealBody =
          (o.renderer === 'handwritten' && Boolean(o.handwrittenText?.trim())) ||
          (o.renderer === 'markdown' && Boolean(o.markdown?.trim())) ||
          (o.renderer === 'transcript' && Boolean(o.transcriptText?.trim())) ||
          (o.renderer === 'sticky' && Boolean(o.stickyCards && o.stickyCards.length > 0)) ||
          (o.renderer === 'flashcards' && Boolean(o.flashcards && o.flashcards.length > 0)) ||
          (o.renderer === 'quiz' && Boolean(o.mcqs && o.mcqs.length > 0)) ||
          (o.renderer === 'mindmap' && Boolean(o.mindMap?.children?.length)) ||
          (o.renderer === 'diagram' && Boolean(o.diagram?.nodes?.length)) ||
          (o.renderer === 'question-paper' && Boolean(o.questionPaper?.sections?.length));
        if (!hasRealBody) {
          throw new Error('Generated output was empty. Please click Retry.');
        }

        setOutputs((prev) => ({ ...prev, [id]: o }));
        setOutputStatuses((prev) => ({ ...prev, [id]: 'done' }));
        return o;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Generation failed.';
        setOutputStatuses((prev) => ({ ...prev, [id]: 'error' }));
        setOutputErrors((prev) => ({ ...prev, [id]: msg }));
        return null;
      }
    },
    [configs, sourceMode, analysis, segments, topicInput]
  );

  const runBatchForIds = useCallback(
    async (
      runnable: StudyMaterialId[],
      overrides?: { analysis?: StructuredLectureAnalysis | null; segments?: TranscriptSegment[] }
    ) => {
      setIsBatchGenerating(true);
      setEditingOutput(false);
      setActiveOutputId(runnable[0]);
      setLastBatchIds((prev) => Array.from(new Set([...prev, ...runnable])));

      const initStatuses: Partial<Record<StudyMaterialId, OutputStatus>> = {};
      for (const id of runnable) initStatuses[id] = 'pending';
      setOutputStatuses((prev) => ({ ...prev, ...initStatuses }));
      setOutputErrors((prev) => {
        const next = { ...prev };
        for (const id of runnable) delete next[id];
        return next;
      });

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);

      let succeeded = 0;
      let failed = 0;
      const queue = [...runnable];
      const worker = async () => {
        while (queue.length > 0) {
          const nextId = queue.shift();
          if (!nextId) break;
          const res = await generateSingle(nextId, overrides);
          if (res) succeeded += 1;
          else failed += 1;
        }
      };
      await Promise.all([worker(), worker()]);
      setIsBatchGenerating(false);

      if (failed === 0 && succeeded > 0) {
        notify(
          hi
            ? `${succeeded} अध्ययन सामग्री सफलतापूर्वक तैयार!`
            : `Generated ${succeeded} of ${runnable.length} study ${runnable.length === 1 ? 'material' : 'materials'}.`
        );
      } else if (succeeded > 0 && failed > 0) {
        setErrorMsg(
          `${succeeded} of ${runnable.length} outputs succeeded, and ${failed} failed. Click Retry Failed to regenerate only the failed items.`
        );
        notify(`Completed ${succeeded}/${runnable.length} (${failed} failed).`);
      } else {
        setErrorMsg('Generation failed for all selected outputs. Check your connection or retry below.');
      }
    },
    [generateSingle, hi, notify]
  );

  const handleGenerateSelected = async () => {
    setErrorMsg(null);
    if (selectedIds.length === 0) {
      setErrorMsg(hi ? 'कृपया कम से कम एक अध्ययन सामग्री चुनें।' : 'Please select at least one study material option before clicking Generate.');
      return;
    }

    const runnable =
      sourceMode === 'topic'
        ? selectedIds.filter((id) => !STUDY_MATERIAL_MAP.get(id)?.lectureOnly)
        : selectedIds;

    if (runnable.length === 0) {
      setErrorMsg('The selected transcript options require a lecture or transcript. Pick notes, visuals, or questions for Topic Mode.');
      return;
    }

    if (sourceMode === 'topic') {
      if (!topicInput.subject.trim() || !topicInput.topic.trim()) {
        setErrorMsg(hi ? 'कृपया Subject और Topic दोनों भरें।' : 'Please enter both Subject and Topic for Study by Topic mode.');
        return;
      }
      // Clear stale results from an unrelated previous run
      setLastBatchIds(runnable);
      await runBatchForIds(runnable);
      return;
    }

    // Lecture Mode: if not yet analyzed, automatically inspect & analyze if URL or manual transcript is ready
    let activeAnalysis = analysis;
    let activeSegs = segments;

    if (!activeAnalysis && activeSegs.length === 0) {
      if (manualTranscriptDraft.trim().length >= 25) {
        setIsBusy(true);
        try {
          const parsedSegs = parseTranscriptText(manualTranscriptDraft.trim());
          if (parsedSegs.length === 0) {
            setErrorMsg('Could not parse transcript text.');
            return;
          }
          activeSegs = parsedSegs;
          setSegments(parsedSegs);
          setTranscriptStatus('manual');
          activeAnalysis = await runAnalysisFromSegments({
            title: titleOverride.trim() || 'Uploaded Lecture Notes',
            channel: channelName || 'Uploaded Transcript',
            platform: sourceUrl ? activePlatform : 'uploaded-file',
            videoId: activeVideoId,
            url: sourceUrl,
            duration: durationSec ?? estimateTranscriptDurationSec(parsedSegs),
            status: 'manual',
            segs: parsedSegs,
          });
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Could not analyze the transcript.');
          return;
        } finally {
          setIsBusy(false);
          setProgressLabel(null);
          setProgressPct(0);
        }
      } else {
        setShowManualTranscript(true);
        setErrorMsg(
          hi
            ? 'पहले ट्रांसक्रिप्ट पेस्ट/अपलोड करें, ऑडियो/वीडियो फ़ाइल जोड़ें, या Study by Topic मोड चुनें।'
            : 'Paste or upload a transcript, upload a short audio/video file, or switch to Study by Topic mode first.'
        );
        return;
      }
    }

    setLastBatchIds(runnable);
    await runBatchForIds(runnable, { analysis: activeAnalysis, segments: activeSegs });
  };

  const handleRetryFailed = async () => {
    const failed = lastBatchIds.filter((id) => outputStatuses[id] === 'error');
    if (failed.length === 0) return;
    setErrorMsg(null);
    await runBatchForIds(failed);
  };

  const handleSaveToLibrary = () => {
    const hasResults = Object.keys(outputs).length > 0;
    if (!analysis && !hasResults) {
      notify(hi ? 'सेव करने के लिए पहले सामग्री तैयार करें।' : 'Analyze a lecture or generate study material first to save.');
      return;
    }
    const now = Date.now();
    const projectTitle =
      sourceMode === 'topic'
        ? `${topicInput.topic || 'Topic Study'} (${topicInput.subject || 'General'})`
        : analysis?.title || titleOverride || 'Saved Lecture';

    const fallbackAnalysis: StructuredLectureAnalysis = analysis ?? {
      videoKey: `topic_${now.toString(36)}`,
      title: projectTitle,
      channelName: 'Study by Topic',
      platform: 'uploaded-file',
      sourceUrl: '',
      videoId: null,
      durationSec: null,
      detectedLanguage: topicInput.language,
      transcriptStatus: 'missing',
      sourceMode: 'topic',
      mainSubject: topicInput.subject || 'General',
      mainChapter: topicInput.chapter || topicInput.topic,
      subtopics: [],
      overview: `Study material generated in Study by Topic mode for ${projectTitle}.`,
      chapters: [],
      definitions: [],
      concepts: [],
      formulas: [],
      examples: [],
      datesAndFacts: [],
      explanations: [],
      examPoints: [],
      importantMoments: [],
      missingSectionsNote: '',
      chunkCount: 0,
      analyzedAt: now,
    };

    const project: SavedLectureProject = {
      id: projectId,
      videoKey: fallbackAnalysis.videoKey,
      sourceUrl,
      title: projectTitle,
      channelName: fallbackAnalysis.channelName,
      thumbnailUrl,
      transcriptSegments: segments,
      analysis: toLegacyVideoAnalysis(fallbackAnalysis),
      structuredAnalysis: fallbackAnalysis,
      sourceMode,
      topicInput: sourceMode === 'topic' ? topicInput : null,
      outputs: {},
      studyOutputs: outputs,
      settings: { ...DEFAULT_VIDEO_EDU_SETTINGS },
      createdAt: now,
      updatedAt: now,
    };
    setSavedLectures(saveLectureProject(uid, project));
    notify(hi ? 'लाइब्रेरी में सेव हुआ!' : 'Saved to My Library!');
  };

  const handleOpenSaved = (project: SavedLectureProject) => {
    setProjectId(project.id);
    setSourceMode(project.sourceMode ?? 'lecture');
    setSourceUrl(project.sourceUrl);
    setTitleOverride(project.title);
    setChannelName(project.channelName);
    setThumbnailUrl(project.thumbnailUrl);
    setActivePlatform(project.analysis.platform);
    setActiveVideoId(project.analysis.videoId);
    setDurationSec(project.analysis.durationSec);
    setDetectedLang(project.analysis.detectedLanguage);
    setSegments(project.transcriptSegments || []);
    setTranscriptStatus(project.analysis.transcriptStatus);
    if (project.topicInput) setTopicInput(project.topicInput);

    if (project.structuredAnalysis) {
      setAnalysis(project.structuredAnalysis);
    } else {
      setAnalysis({
        videoKey: project.videoKey,
        title: project.title,
        channelName: project.channelName,
        platform: project.analysis.platform,
        sourceUrl: project.sourceUrl,
        videoId: project.analysis.videoId,
        durationSec: project.analysis.durationSec,
        detectedLanguage: project.analysis.detectedLanguage,
        transcriptStatus: project.analysis.transcriptStatus,
        sourceMode: 'lecture',
        mainSubject: 'General',
        mainChapter: project.title,
        subtopics: [],
        overview: project.analysis.overview,
        chapters: project.analysis.chapters.map((c) => ({ ...c, timestampLabel: c.timestampLabel || formatTimestamp(c.startSec) })),
        definitions: project.analysis.definitions,
        concepts: project.analysis.explanations,
        formulas: project.analysis.formulas,
        examples: project.analysis.examples,
        datesAndFacts: [],
        explanations: project.analysis.explanations,
        examPoints: [],
        importantMoments: project.analysis.importantMoments,
        missingSectionsNote: project.analysis.missingSectionsNote || '',
        chunkCount: 1,
        analyzedAt: project.analysis.analyzedAt,
      });
    }

    const loadedOutputs = project.studyOutputs ?? {};
    setOutputs(loadedOutputs);
    const doneKeys = Object.keys(loadedOutputs) as StudyMaterialId[];
    const statuses: Partial<Record<StudyMaterialId, OutputStatus>> = {};
    for (const k of doneKeys) statuses[k] = 'done';
    setOutputStatuses(statuses);
    if (doneKeys.length > 0) setActiveOutputId(doneKeys[0]);
    setSavedOpen(false);
    notify(hi ? `खोला गया: ${project.title}` : `Opened: ${project.title}`);
  };

  const handleDeleteSaved = (id: string) => {
    setSavedLectures(deleteLectureProject(uid, id));
    notify(hi ? 'लाइब्रेरी से हटाया गया।' : 'Removed from library.');
  };

  const handleAskExplain = async (promptOverride?: string) => {
    const q = (promptOverride ?? explainInput).trim();
    if (!q || !analysis || isExplaining) return;
    if (!promptOverride) setExplainInput('');
    const userMsg: ExplainMessage = { id: `u_${Date.now()}`, role: 'user', content: q };
    setExplainMessages((prev) => [...prev, userMsg]);
    setIsExplaining(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/video/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          question: q,
          analysis: toLegacyVideoAnalysis(analysis),
          segments,
          settings: { ...DEFAULT_VIDEO_EDU_SETTINGS, language: hi ? 'Hindi' : 'English' },
          history: explainMessages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { answer?: string; error?: string };
      if (!res.ok) throw new Error(json.error || 'Could not answer right now.');
      setExplainMessages((prev) => [...prev, { id: `a_${Date.now()}`, role: 'assistant', content: json.answer || 'No reply.' }]);
    } catch (err) {
      setExplainMessages((prev) => [
        ...prev,
        { id: `e_${Date.now()}`, role: 'assistant', content: err instanceof Error ? err.message : 'Unable to reply.' },
      ]);
    } finally {
      setIsExplaining(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      notify(hi ? 'कॉपी किया गया!' : 'Copied to clipboard.');
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    } catch {
      notify(hi ? 'कॉपी नहीं हो सका।' : 'Could not copy text.');
    }
  };

  const handleDownloadDocx = async (output: StudyGeneratedOutput) => {
    try {
      const text = formatOutputExportText(output);
      if (!text.trim()) throw new Error('Generated content is empty.');
      await downloadAsDocx(output.title, output.sourceNotice || output.configSummary, text);
      notify(hi ? 'DOCX फ़ाइल डाउनलोड हुई!' : 'Downloaded as DOCX.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not export DOCX.';
      setErrorMsg(`DOCX Export Error: ${msg}`);
      notify(hi ? 'DOCX निर्यात विफल रहा।' : 'DOCX export failed.');
    }
  };

  const handleDownloadPdf = (output: StudyGeneratedOutput) => {
    try {
      const text = formatOutputExportText(output);
      exportStudyMaterialToPdf({
        title: output.title,
        subtitle: output.sourceNotice || output.configSummary,
        bodyText: text,
        style: output.renderer === 'handwritten' ? 'notebook' : 'document',
        fileName: output.title,
      });
      notify(hi ? 'PDF डाउनलोड हुआ!' : 'Downloaded as PDF.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not export PDF.';
      setErrorMsg(`PDF Export Error: ${msg}`);
      notify(hi ? 'PDF निर्यात विफल रहा।' : 'PDF export failed.');
    }
  };

  const handleEditActiveContent = (nextText: string) => {
    setOutputs((prev) => {
      const cur = prev[activeOutputId];
      if (!cur) return prev;
      if (cur.renderer === 'handwritten') return { ...prev, [activeOutputId]: { ...cur, handwrittenText: nextText } };
      if (cur.renderer === 'transcript') return { ...prev, [activeOutputId]: { ...cur, transcriptText: nextText } };
      return { ...prev, [activeOutputId]: { ...cur, markdown: nextText } };
    });
  };

  const resultTabIds = useMemo(() => {
    const keys = new Set<StudyMaterialId>();
    for (const k of Object.keys(outputStatuses) as StudyMaterialId[]) keys.add(k);
    for (const k of Object.keys(outputs) as StudyMaterialId[]) keys.add(k);
    return Array.from(keys);
  }, [outputStatuses, outputs]);

  const activeOutput = outputs[activeOutputId];
  const activeStatus = outputStatuses[activeOutputId] ?? 'idle';
  const activeError = outputErrors[activeOutputId];

  const isTextEditable =
    activeOutput &&
    (activeOutput.renderer === 'markdown' ||
      activeOutput.renderer === 'handwritten' ||
      activeOutput.renderer === 'transcript');

  const editableTextValue = activeOutput
    ? activeOutput.renderer === 'handwritten'
      ? activeOutput.handwrittenText ?? ''
      : activeOutput.renderer === 'transcript'
        ? activeOutput.transcriptText ?? ''
        : activeOutput.markdown ?? ''
    : '';

  const filteredTranscript = useMemo(() => {
    const q = transcriptSearch.trim().toLowerCase();
    if (!q) return segments.slice(0, 350);
    return segments.filter((s) => s.text.toLowerCase().includes(q)).slice(0, 350);
  }, [segments, transcriptSearch]);

  const showSelectionPanel = true;

  const countByCategory = useCallback((cat: StudyCategoryId) => STUDY_MATERIALS.filter((m) => m.category === cat).length, []);

  return (
    <div className="flex flex-col h-screen min-w-0 flex-1 bg-[#FAF8FF] dark:bg-[#080D1A] text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <header className="no-print flex items-center justify-between gap-3 h-16 px-4 sm:px-6 border-b border-[#E4E7F5] dark:border-slate-800/80 bg-white/90 dark:bg-[#080D1A]/90 backdrop-blur-md shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo size={28} className="lg:hidden" />
          <span className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl bg-[#004AC6] text-white shrink-0">
            <BookOpen className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold leading-tight truncate">
              {studioMode === 'converter'
                ? hi
                  ? 'लेक्चर-टू-नोट्स कन्वर्टर'
                  : 'Lecture to Notes Converter'
                : 'Lecture to Study Materials'}
            </h1>
            <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {studioMode === 'converter'
                ? hi
                  ? 'लेक्चर ट्रांसक्रिप्ट से टाइमस्टैम्प वाले नोट्स, सूत्र व फ्लैशकार्ड्स'
                  : 'Structured notes with timestamps, headings, TL;DR, formulas & flashcards'
                : hi
                  ? 'लेक्चर ट्रांसक्रिप्ट, मीडिया फ़ाइल या विषय से 42 अध्ययन सामग्री बनाएँ'
                  : 'Turn lecture transcripts, uploaded media, or topics into 42 structured study materials'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Lecture tool mode"
            className="hidden md:inline-flex items-center rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F4F6FD] dark:bg-[#131C30] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'converter'}
              onClick={() => setStudioMode('converter')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                studioMode === 'converter'
                  ? 'bg-white dark:bg-[#0B1221] text-[#004AC6] dark:text-[#93C5FD] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {hi ? 'क्विक कन्वर्टर' : 'Quick Converter'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'full' && sourceMode === 'lecture'}
              onClick={() => {
                setStudioMode('full');
                setSourceMode('lecture');
              }}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                studioMode === 'full' && sourceMode === 'lecture'
                  ? 'bg-white dark:bg-[#0B1221] text-[#004AC6] dark:text-[#93C5FD] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {hi ? 'Full Studio' : 'Full Studio'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'full' && sourceMode === 'topic'}
              onClick={() => {
                setStudioMode('full');
                setSourceMode('topic');
              }}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                studioMode === 'full' && sourceMode === 'topic'
                  ? 'bg-white dark:bg-[#0B1221] text-[#004AC6] dark:text-[#93C5FD] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {hi ? 'Study by Topic' : 'Study by Topic'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleSaveToLibrary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] hover:border-[#004AC6]/50 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{hi ? 'सेव करें' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSavedOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EFF4FF] dark:bg-[#162138] hover:bg-[#E1EBFF] dark:hover:bg-[#1D2B48] text-[#004AC6] dark:text-[#93C5FD] px-3 py-1.5 text-xs font-semibold"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{hi ? 'लाइब्रेरी' : 'Saved'}</span>
            <span className="tabular-nums">({savedLectures.length})</span>
          </button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 text-xs font-medium shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* Main Scroll Area */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="mx-auto max-w-6xl space-y-5">
          {studioMode === 'converter' ? (
            <YouTubeLectureConverter
              medium={effectiveMedium}
              studentLevel={studentLevel}
              onOpenInHandwrittenStudio={(payload) => onOpenInHandwrittenStudio(payload)}
              onSwitchToFullStudio={() => setStudioMode('full')}
            />
          ) : (
            <>
          {/* Mobile Mode Toggle */}
          <div
            role="tablist"
            aria-label="Study mode mobile"
            className="no-print md:hidden grid grid-cols-3 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F4F6FD] dark:bg-[#131C30] p-1"
          >
            <button
              type="button"
              role="tab"
              onClick={() => setStudioMode('converter')}
              className="rounded-lg py-1.5 text-xs font-semibold transition-colors text-slate-600 dark:text-slate-400"
            >
              Converter
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'lecture'}
              onClick={() => setSourceMode('lecture')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                sourceMode === 'lecture'
                  ? 'bg-white dark:bg-[#0B1221] text-[#004AC6] dark:text-[#93C5FD] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Lecture Mode
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'topic'}
              onClick={() => setSourceMode('topic')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                sourceMode === 'topic'
                  ? 'bg-white dark:bg-[#0B1221] text-[#004AC6] dark:text-[#93C5FD] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Study by Topic
            </button>
          </div>

          {/* 1. INPUT CARD (Lecture Mode OR Study by Topic Mode) */}
          <section className="no-print rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 sm:p-6 shadow-sm space-y-4">
            {sourceMode === 'lecture' ? (
              <>
                {/* Secondary transcript/media actions + real backend limits */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={transcriptFileRef}
                      type="file"
                      accept=".txt,.srt,.vtt,.md,.docx"
                      className="hidden"
                      onChange={(e) => void handleTranscriptFileUpload(e)}
                    />
                    <input
                      ref={mediaFileRef}
                      type="file"
                      accept={[...capabilities.supportedVideoMimeTypes, ...capabilities.supportedAudioMimeTypes].join(',')}
                      className="hidden"
                      onChange={(e) => void handleMediaFileUpload(e)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowManualTranscript((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#131C30] hover:border-[#004AC6]/50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#93C5FD]" />
                      <span>{hi ? 'ट्रांसक्रिप्ट पेस्ट करें' : 'Paste Transcript'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => transcriptFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#131C30] hover:border-[#004AC6]/50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <FileUp className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                      <span>{hi ? 'ट्रांसक्रिप्ट अपलोड (.TXT/.SRT/.VTT/.DOCX)' : 'Upload Transcript'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => mediaFileRef.current?.click()}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#131C30] hover:border-[#004AC6]/50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50"
                    >
                      <Video className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>
                        {hi
                          ? `ऑडियो/वीडियो अपलोड (≤${capabilities.maxMediaMB} MB)`
                          : `Upload Audio/Video (≤${capabilities.maxMediaMB} MB)`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClear}
                      aria-label="Clear lecture input"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] hover:border-slate-400 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{hi ? 'Clear' : 'Clear'}</span>
                    </button>
                  </div>

                  <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <Info className="h-3.5 w-3.5 shrink-0 text-[#004AC6] dark:text-[#93C5FD]" />
                    <span>
                      {hi
                        ? `लिंक विश्लेषण अभी अक्षम है · ट्रांसक्रिप्ट (${capabilities.maxLectureDurationHours}h तक) या ऑडियो/वीडियो अपलोड करें`
                        : `Link analysis is disabled · Transcripts supported up to ${capabilities.maxLectureDurationHours}h`}
                    </span>
                  </p>
                </div>

                {/* Progress bar */}
                {isBusy && progressLabel && (
                  <div className="rounded-xl border border-[#BFD8FF] dark:border-[#2C4E80] bg-[#EFF5FF] dark:bg-[#122548] p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{progressLabel}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#DCEBFF] dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#004AC6] transition-all duration-500"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Honest caption unavailable / manual transcript drawer */}
                {showManualTranscript && (
                  <div className="rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F8FAFF] dark:bg-[#0D1528] p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                          {hi ? 'ट्रांसक्रिप्ट पेस्ट या अपलोड करें' : 'Paste or Upload Lecture Transcript'}
                        </h2>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          {transcriptMessage ||
                            'Accepts .txt, .srt, .vtt, .md, and .docx transcripts (up to 4 MB payload). Real timestamps are preserved.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowManualTranscript(false)}
                        aria-label="Hide transcript box"
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={titleOverride}
                      onChange={(e) => setTitleOverride(e.target.value)}
                      placeholder={hi ? 'लेक्चर शीर्षक (वैकल्पिक)' : 'Lecture title (optional)'}
                      aria-label="Lecture title"
                      className="w-full rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                    />
                    <textarea
                      value={manualTranscriptDraft}
                      onChange={(e) => setManualTranscriptDraft(e.target.value)}
                      rows={6}
                      placeholder={
                        hi
                          ? 'यहाँ पूरी लेक्चर ट्रांसक्रिप्ट पेस्ट करें… ([00:00] टाइमस्टैम्प समर्थित)'
                          : 'Paste full lecture transcript here… (timestamps like [01:25] or SRT/VTT cues are preserved)'
                      }
                      aria-label="Manual lecture transcript"
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] p-3 text-xs font-mono text-slate-800 dark:text-slate-200 focus:border-[#004AC6] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {manualTranscriptDraft.length.toLocaleString()} characters
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleAnalyzeManualTranscript()}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{hi ? 'Analyze Transcript' : 'Analyze Transcript'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* STUDY BY TOPIC MODE (No YouTube link required!) */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm sm:text-base text-slate-900 dark:text-white">
                      {hi ? 'Study by Topic (बिना वीडियो लिंक के)' : 'Study by Topic — No Video Link Required'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {hi
                        ? 'यह सामग्री सामान्य विषय ज्ञान पर आधारित होगी (किसी विशेष पाठ्यपुस्तक या वीडियो से नहीं)।'
                        : 'Generated from general subject knowledge — not from a supplied textbook or recorded lecture.'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Subject <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="text"
                      value={topicInput.subject}
                      onChange={(e) => setTopicInput((p) => ({ ...p, subject: e.target.value }))}
                      placeholder="e.g. Science, Physics, History"
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Class / Level</span>
                    <input
                      type="text"
                      value={topicInput.studentClass}
                      onChange={(e) => setTopicInput((p) => ({ ...p, studentClass: e.target.value }))}
                      placeholder="e.g. Class 8, Class 10, B.Sc"
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Chapter (optional)</span>
                    <input
                      type="text"
                      value={topicInput.chapter}
                      onChange={(e) => setTopicInput((p) => ({ ...p, chapter: e.target.value }))}
                      placeholder="e.g. Force and Laws of Motion"
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1 sm:col-span-2 lg:col-span-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Topic <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="text"
                      value={topicInput.topic}
                      onChange={(e) => setTopicInput((p) => ({ ...p, topic: e.target.value }))}
                      placeholder="e.g. Newton's Laws of Motion"
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Course / Focus (optional)</span>
                    <input
                      type="text"
                      value={topicInput.board || ''}
                      onChange={(e) => setTopicInput((p) => ({ ...p, board: e.target.value }))}
                      placeholder="e.g. Exam revision, Semester 2, General"
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Default Language</span>
                    <select
                      value={topicInput.language}
                      onChange={(e) => {
                        const nextLang = e.target.value as StudyLanguage;
                        setTopicInput((p) => ({ ...p, language: nextLang }));
                        setConfigs((prev) => {
                          const next = { ...prev };
                          for (const id of selectedIds) {
                            const cur = next[id] ?? getDefaultOutputConfig(id, nextLang);
                            next[id] = { ...cur, language: nextLang };
                          }
                          return next;
                        });
                      }}
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                    >
                      {STUDY_LANGUAGES.map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/35 p-3 text-xs text-rose-800 dark:text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="flex-1">{errorMsg}</div>
              </div>
            )}
          </section>

          {/* 2. LECTURE PREVIEW & STRUCTURED ANALYSIS SUMMARY */}
          {sourceMode === 'lecture' && (analysis || titleOverride) && (
            <section className="no-print rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 sm:p-5 shadow-sm space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                {thumbnailUrl && (
                  <div className="md:col-span-4 rounded-xl overflow-hidden bg-slate-950 aspect-video border border-[#E4E7F5] dark:border-slate-800">
                    <img src={thumbnailUrl} alt={titleOverride || 'Video thumbnail'} className="w-full h-full object-cover" />
                  </div>
                )}

                <div className={`${thumbnailUrl ? 'md:col-span-8' : 'md:col-span-12'} space-y-2`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="font-display text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
                      {analysis?.title || titleOverride || 'Lecture Preview'}
                    </h2>
                    {sourceUrl && (
                      <a
                        href={sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#004AC6] dark:text-[#93C5FD] hover:underline shrink-0"
                      >
                        <span>Open Source</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {[
                      channelName || analysis?.channelName,
                      durationSec ? `Duration ${formatTimestamp(durationSec)}` : '',
                      `Language: ${detectedLang}`,
                      transcriptStatus === 'available'
                        ? 'Public captions loaded'
                        : transcriptStatus === 'manual'
                          ? 'Uploaded/pasted transcript'
                          : transcriptStatus === 'missing'
                            ? 'Captions unavailable'
                            : transcriptStatus === 'restricted'
                              ? 'Captions restricted'
                              : '',
                      analysis?.chunkCount ? `${analysis.chunkCount} ${analysis.chunkCount === 1 ? 'chunk' : 'chunks'} analyzed` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>

                  {analysis && (
                    <>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {analysis.overview}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <strong className="text-slate-700 dark:text-slate-200">Subject:</strong> {analysis.mainSubject}
                        {' · '}
                        <strong className="text-slate-700 dark:text-slate-200">Chapter:</strong> {analysis.mainChapter}
                      </p>
                      {analysis.missingSectionsNote && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-2.5 py-1.5">
                          {analysis.missingSectionsNote}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              {analysis && (
                <div className="border-t border-[#E4E7F5] dark:border-slate-800 pt-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lecture analysis sections">
                    {(
                      [
                        ['overview', 'Subtopics'],
                        ['definitions', `Definitions (${analysis.definitions.length})`],
                        ['concepts', `Concepts (${analysis.concepts.length})`],
                        ['formulas', `Formulas (${analysis.formulas.length})`],
                        ['examples', `Examples (${analysis.examples.length})`],
                        ['dates', `Dates & Facts (${analysis.datesAndFacts.length})`],
                        ['exam', `Exam Points (${analysis.examPoints.length})`],
                        ['chapters', `Chapters (${analysis.chapters.length})`],
                      ] as const
                    ).map(([tabId, label]) => (
                      <button
                        key={tabId}
                        type="button"
                        role="tab"
                        aria-selected={analysisTab === tabId}
                        onClick={() => setAnalysisTab(tabId)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                          analysisTab === tabId
                            ? 'bg-[#004AC6] text-white'
                            : 'bg-[#F4F6FD] dark:bg-[#131C30] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="text-xs text-slate-700 dark:text-slate-300 max-h-56 overflow-y-auto pr-1">
                    {analysisTab === 'overview' && (
                      <div className="flex flex-wrap gap-2">
                        {analysis.subtopics.length > 0
                          ? analysis.subtopics.map((st, i) => (
                              <span key={i} className="rounded-lg bg-[#F4F6FD] dark:bg-[#131C30] border border-[#E4E7F5] dark:border-slate-800 px-2.5 py-1">
                                {st}
                              </span>
                            ))
                          : 'No subtopics extracted.'}
                      </div>
                    )}
                    {analysisTab === 'formulas' && (
                      <ul className="space-y-1.5 font-mono">
                        {analysis.formulas.length > 0
                          ? analysis.formulas.map((f, i) => (
                              <li key={i} className="rounded-lg bg-[#F4F6FD] dark:bg-[#131C30] px-3 py-1.5">{f}</li>
                            ))
                          : <li>No explicit formulas found in this lecture.</li>}
                      </ul>
                    )}
                    {analysisTab === 'chapters' && (
                      <ul className="space-y-2">
                        {analysis.chapters.map((ch) => (
                          <li key={ch.index} className="rounded-lg bg-[#FAFBFD] dark:bg-[#131C30] border border-[#E4E7F5] dark:border-slate-800 p-2.5">
                            <div className="flex items-center justify-between gap-2 font-semibold text-slate-900 dark:text-white">
                              <span>{ch.index}. {ch.title}</span>
                              {ch.startSec >= 0 && (
                                <a
                                  href={buildTimestampJumpUrl(activePlatform, sourceUrl, activeVideoId, ch.startSec) || '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-[#004AC6] dark:text-[#93C5FD] tabular-nums hover:underline"
                                >
                                  <Clock className="h-3 w-3" />
                                  {formatTimestamp(ch.startSec)}
                                </a>
                              )}
                            </div>
                            <p className="text-slate-600 dark:text-slate-400 mt-1">{ch.summary}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                    {(['definitions', 'concepts', 'examples', 'dates', 'exam'] as const).includes(analysisTab as never) && (
                      <ul className="space-y-1.5">
                        {(
                          analysisTab === 'definitions'
                            ? analysis.definitions
                            : analysisTab === 'concepts'
                              ? analysis.concepts
                              : analysisTab === 'examples'
                                ? analysis.examples
                                : analysisTab === 'dates'
                                  ? analysis.datesAndFacts
                                  : analysis.examPoints
                        ).map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item.term && <strong className="text-slate-900 dark:text-white">{item.term}: </strong>}
                            {item.text}
                            {item.timestampLabel && (
                              <span className="ml-1.5 text-[10px] font-mono text-[#004AC6] dark:text-[#93C5FD]">
                                [{item.timestampLabel}]
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 3. 42-OPTION STUDY MATERIAL SELECTION PANEL (shown right after link paste or in Topic Mode) */}
          {showSelectionPanel && (
            <section
              aria-label="Study material selection panel"
              data-testid="study-selection-panel"
              className="no-print rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 sm:p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm sm:text-base text-slate-900 dark:text-white">
                    {hi ? 'अध्ययन सामग्री चुनें (42 विकल्प)' : 'Choose Study Materials (42 Options)'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {sourceMode === 'lecture'
                      ? 'Nothing generates automatically on paste — select any combination below, tune settings, then click Generate.'
                      : 'Select any study materials below for your topic (transcript-only options are disabled in Topic Mode).'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 px-2 py-1"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const starter: StudyMaterialId[] = ['handwritten-style-notes', 'short-notes', 'mind-maps', 'sticky-notes', 'mcqs', 'question-paper'];
                      setSelectedIds(starter);
                      setConfigs((prev) => {
                        const next = { ...prev };
                        for (const id of starter) {
                          if (!next[id]) next[id] = getDefaultOutputConfig(id, sourceMode === 'topic' ? topicInput.language : 'English');
                        }
                        return next;
                      });
                    }}
                    className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#131C30] hover:border-[#004AC6]/60 px-2.5 py-1 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD]"
                  >
                    Popular Pack (6)
                  </button>
                </div>
              </div>

              {/* Search + Category Tabs */}
              <div className="flex flex-col md:flex-row md:items-center gap-2.5">
                <div className="relative md:w-64 shrink-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={optionSearch}
                    onChange={(e) => setOptionSearch(e.target.value)}
                    placeholder="Search 42 options…"
                    aria-label="Search study material options"
                    className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Study material categories">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === 'all'}
                    onClick={() => setCategoryFilter('all')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-[#004AC6] text-white'
                        : 'bg-[#F4F6FD] dark:bg-[#131C30] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    All (42)
                  </button>
                  {STUDY_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={categoryFilter === cat.id}
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        categoryFilter === cat.id
                          ? 'bg-[#004AC6] text-white'
                          : 'bg-[#F4F6FD] dark:bg-[#131C30] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {cat.code}. {hi ? cat.labelHi : cat.label} ({countByCategory(cat.id)})
                    </button>
                  ))}
                </div>
              </div>

              {/* Option Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredMaterials.map((m) => {
                  const isSelected = selectedIds.includes(m.id);
                  const disabled = sourceMode === 'topic' && Boolean(m.lectureOnly);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleOption(m.id)}
                      aria-pressed={isSelected}
                      data-testid={`option-card-${m.id}`}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                        disabled
                          ? 'border-[#E4E7F5] dark:border-slate-800/60 bg-slate-50 dark:bg-[#0D1322] opacity-50 cursor-not-allowed'
                          : isSelected
                            ? 'border-[#004AC6] bg-[#EFF5FF] dark:bg-[#142544] ring-1 ring-[#004AC6]/30'
                            : 'border-[#E4E7F5] dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0D1528] hover:border-[#004AC6]/50'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border text-white transition-colors ${
                          isSelected
                            ? 'border-[#004AC6] bg-[#004AC6]'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#131C30]'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                            {hi ? m.labelHi : m.label}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
                            {m.number}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {disabled ? 'Requires lecture transcript' : m.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Generate Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E4E7F5] dark:border-slate-800">
                <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  <strong className="text-slate-900 dark:text-white">{selectedIds.length}</strong>{' '}
                  {selectedIds.length === 1 ? 'option' : 'options'} selected
                </span>
                <div className="flex items-center gap-2">
                  {analysis && (
                    <button
                      type="button"
                      onClick={() => setShowExplainPanel((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
                    >
                      <MessageSquareText className="h-3.5 w-3.5 text-[#004AC6] dark:text-[#93C5FD]" />
                      <span>Explain Lecture</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="generate-study-material-top-btn"
                    onClick={() => void handleGenerateSelected()}
                    disabled={isBatchGenerating || isBusy || selectedIds.length === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold shadow-sm tracking-tight"
                  >
                    {isBatchGenerating || isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span>
                      {isBatchGenerating
                        ? 'GENERATING…'
                        : `GENERATE STUDY MATERIAL (${selectedIds.length})`}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* 4. DYNAMIC SETTINGS PANEL (shows ONLY relevant controls for each selected option!) */}
          {showSelectionPanel && selectedIds.length > 0 && (
            <div className="no-print space-y-3">
              <OutputSettingsPanel
                selectedIds={selectedIds}
                configs={configs}
                onUpdateConfig={updateConfig}
                language={language}
              />

              {/* Prominent primary Generate CTA directly beneath settings so users never miss it */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BFD8FF] dark:border-[#2C4E80] bg-[#EFF5FF] dark:bg-[#10203E] p-4 shadow-sm">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Ready to create {selectedIds.length} study {selectedIds.length === 1 ? 'material' : 'materials'}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    All configured pages, question counts, marks, languages, and styles above will be sent to the generator.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="generate-study-material-btn"
                  onClick={() => void handleGenerateSelected()}
                  disabled={isBatchGenerating || isBusy || selectedIds.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-60 text-white px-6 py-3 text-sm font-bold shadow-md whitespace-nowrap"
                >
                  {isBatchGenerating || isBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>
                    {isBatchGenerating
                      ? 'GENERATING STUDY MATERIAL…'
                      : 'GENERATE STUDY MATERIAL'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 4B. REAL MULTI-STAGE GENERATION PROGRESS PANEL */}
          {(isBatchGenerating || isBusy || lastBatchIds.length > 0) && (
            <GenerationProgressPanel
              sourceMode={sourceMode}
              hasAnalysis={Boolean(analysis)}
              isAnalyzing={isBusy}
              itemIds={lastBatchIds.length > 0 ? lastBatchIds : selectedIds}
              statuses={outputStatuses}
              errors={outputErrors}
              isRunning={isBatchGenerating}
              onRetryItem={(id) => void generateSingle(id)}
              onRetryAllFailed={() => void handleRetryFailed()}
              onSelectTab={(id) => {
                setActiveOutputId(id);
                setEditingOutput(false);
                resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          )}

          {/* 5. EXPLAIN THIS LECTURE Q&A */}
          {showExplainPanel && analysis && (
            <section className="no-print rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-[#004AC6] dark:text-[#93C5FD]" />
                  <span>Explain This Lecture</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowExplainPanel(false)}
                  aria-label="Close Explain panel"
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-2.5 pr-1">
                {explainMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ask any doubt about the analyzed lecture in English, Hindi, or Hinglish.
                  </p>
                ) : (
                  explainMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#EFF5FF] dark:bg-[#162747] text-slate-900 dark:text-slate-100 ml-8'
                          : 'bg-[#FAFBFD] dark:bg-[#131C30] border border-[#E4E7F5] dark:border-slate-800 mr-4'
                      }`}
                    >
                      {m.role === 'assistant' ? <MarkdownRenderer content={m.content} /> : m.content}
                    </div>
                  ))
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={explainInput}
                  onChange={(e) => setExplainInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isExplaining) {
                      e.preventDefault();
                      void handleAskExplain();
                    }
                  }}
                  placeholder="Ask a question about this lecture…"
                  className="flex-1 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAskExplain()}
                  disabled={isExplaining || !explainInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold"
                >
                  {isExplaining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>Ask</span>
                </button>
              </div>
            </section>
          )}

          {/* 6. RESULTS & DOWNLOAD WORKSPACE */}
          {resultTabIds.length > 0 && (
            <section
              ref={resultsRef}
              aria-label="Generated study materials workspace"
              data-testid="study-results-workspace"
              className="rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 sm:p-6 shadow-sm space-y-4"
            >
              {/* Output switcher tabs */}
              <div className="no-print flex flex-wrap items-center gap-1.5 border-b border-[#E4E7F5] dark:border-slate-800 pb-3" role="tablist" aria-label="Generated outputs">
                {resultTabIds.map((id) => {
                  const meta = STUDY_MATERIAL_MAP.get(id);
                  const st = outputStatuses[id];
                  const active = activeOutputId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setActiveOutputId(id);
                        setEditingOutput(false);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#004AC6] text-white'
                          : 'bg-[#F4F6FD] dark:bg-[#131C30] text-slate-700 dark:text-slate-300 hover:bg-[#E8EFFF] dark:hover:bg-[#1A2640]'
                      }`}
                    >
                      {st === 'generating' && <Loader2 className="h-3 w-3 animate-spin" />}
                      {st === 'done' && <CheckCircle2 className="h-3 w-3" />}
                      {st === 'error' && <AlertCircle className="h-3 w-3 text-rose-400" />}
                      <span>{meta?.label ?? id}</span>
                    </button>
                  );
                })}
              </div>

              {/* Action Toolbar for Active Output */}
              {activeOutput && (
                <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#F7F9FF] dark:bg-[#0D1528] p-2.5">
                  <div className="min-w-0 px-1">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {activeOutput.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeOutput.configSummary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isTextEditable && (
                      <button
                        type="button"
                        onClick={() => setEditingOutput((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
                      >
                        {editingOutput ? <Eye className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                        <span>{editingOutput ? 'Read Online' : 'Edit'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void generateSingle(activeOutputId)}
                      disabled={activeStatus === 'generating'}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${activeStatus === 'generating' ? 'animate-spin' : ''}`} />
                      <span>Regenerate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(activeOutputId, formatOutputExportText(activeOutput))}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
                    >
                      {copiedKey === activeOutputId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(activeOutput)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadDocx(activeOutput)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>DOCX</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#004AC6]/50"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveToLibrary}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Save to Library</span>
                    </button>
                    {HANDWRITTEN_EXPORTABLE.has(activeOutput.id) && editableTextValue.trim() && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenInHandwrittenStudio({
                            title: activeOutput.title,
                            subject: sourceMode === 'topic' ? topicInput.subject : analysis?.mainSubject || 'Lecture Notes',
                            mode: 'notes',
                            text: editableTextValue,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#004AC6]/40 bg-[#EFF5FF] dark:bg-[#162849] text-[#004AC6] dark:text-[#93C5FD] px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <PenTool className="h-3.5 w-3.5" />
                        <span>Handwritten Studio</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Active Result Body (wrapped in .print-area for crisp printing) */}
              <div className="print-area">
                {activeStatus === 'generating' && !activeOutput && (
                  <div className="flex flex-col items-center justify-center py-14 gap-3 text-slate-500 dark:text-slate-400">
                    <Loader2 className="h-7 w-7 animate-spin text-[#004AC6]" />
                    <p className="text-sm font-medium">
                      Generating {STUDY_MATERIAL_MAP.get(activeOutputId)?.label ?? activeOutputId}…
                    </p>
                  </div>
                )}

                {activeStatus === 'error' && (
                  <div role="alert" className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/35 p-4 text-xs text-rose-800 dark:text-rose-200 space-y-2">
                    <p className="font-semibold">Could not generate this output.</p>
                    <p>{activeError}</p>
                    <button
                      type="button"
                      onClick={() => void generateSingle(activeOutputId)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}

                {activeOutput && (
                  <div className="space-y-3">
                    {activeOutput.sourceNotice && activeOutput.renderer !== 'handwritten' && activeOutput.renderer !== 'question-paper' && (
                      <p className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                        {activeOutput.sourceNotice}
                      </p>
                    )}

                    {editingOutput && isTextEditable ? (
                      <textarea
                        value={editableTextValue}
                        onChange={(e) => handleEditActiveContent(e.target.value)}
                        rows={18}
                        aria-label="Edit generated study material"
                        className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAFBFD] dark:bg-[#0D1528] p-4 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 leading-relaxed focus:border-[#004AC6] focus:outline-none"
                      />
                    ) : activeOutput.renderer === 'handwritten' ? (
                      <HandwrittenNotesPreview
                        title={activeOutput.title}
                        text={activeOutput.handwrittenText || ''}
                        style={activeOutput.handwrittenStyle}
                        requestedPages={activeOutput.handwrittenPages}
                        language={language}
                        sourceNotice={activeOutput.sourceNotice}
                      />
                    ) : activeOutput.renderer === 'sticky' && activeOutput.stickyCards ? (
                      <VideoStickyNotesBoard
                        cards={activeOutput.stickyCards as GeneratedStickyCard[]}
                        onChange={(next) =>
                          setOutputs((prev) => ({
                            ...prev,
                            [activeOutputId]: { ...activeOutput, stickyCards: next },
                          }))
                        }
                        title={activeOutput.title}
                        subject={sourceMode === 'topic' ? topicInput.subject : analysis?.mainSubject || 'Lecture'}
                        platform={activePlatform}
                        sourceUrl={sourceUrl}
                        videoId={activeVideoId}
                        uid={uid}
                        language={language}
                        onNotify={notify}
                      />
                    ) : activeOutput.renderer === 'mindmap' && activeOutput.mindMap ? (
                      <VideoMindMapView
                        root={activeOutput.mindMap}
                        title={activeOutput.title}
                        language={language}
                        onNotify={notify}
                      />
                    ) : activeOutput.renderer === 'diagram' && activeOutput.diagram ? (
                      <VisualDiagramView
                        data={activeOutput.diagram}
                        language={language}
                        onNotify={notify}
                      />
                    ) : activeOutput.renderer === 'flashcards' && activeOutput.flashcards ? (
                      <FlashcardsFlipViewer
                        cards={activeOutput.flashcards}
                        title={activeOutput.title}
                        subject={sourceMode === 'topic' ? topicInput.subject : analysis?.mainSubject || 'Lecture'}
                        uid={uid}
                        language={language}
                        onNotify={notify}
                      />
                    ) : activeOutput.renderer === 'quiz' && activeOutput.mcqs ? (
                      <VideoQuizPlayer
                        items={activeOutput.mcqs as GeneratedMcqItem[]}
                        mode="mcqs"
                        platform={activePlatform}
                        sourceUrl={sourceUrl}
                        videoId={activeVideoId}
                        language={language}
                      />
                    ) : activeOutput.renderer === 'question-paper' && activeOutput.questionPaper ? (
                      <QuestionPaperView
                        paper={activeOutput.questionPaper}
                        language={language}
                        sourceNotice={activeOutput.sourceNotice}
                      />
                    ) : activeOutput.renderer === 'transcript' ? (
                      <div className="space-y-3">
                        <div className="no-print flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <span>{activeOutput.isTranslated ? 'Translated transcript (verify key terms against original audio).' : 'Generated strictly from provided transcript segments.'}</span>
                        </div>
                        <pre className="whitespace-pre-wrap break-words rounded-2xl border border-[#E4E7F5] dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#0D1528] p-4 sm:p-6 text-xs sm:text-sm font-mono leading-relaxed text-slate-800 dark:text-slate-200 max-h-[600px] overflow-y-auto">
                          {activeOutput.transcriptText || ''}
                        </pre>
                      </div>
                    ) : (
                      <PaginatedMarkdownView
                        title={activeOutput.title}
                        markdown={activeOutput.markdown || ''}
                        subtitle={activeOutput.configSummary}
                      />
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Optional searchable raw transcript viewer */}
          {sourceMode === 'lecture' && segments.length > 0 && (
            <details className="no-print rounded-2xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] p-4 shadow-sm">
              <summary className="cursor-pointer text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>Raw Source Transcript ({segments.length} segments)</span>
                <span className="text-[11px] font-normal text-slate-500">Click to expand & search</span>
              </summary>
              <div className="mt-3 space-y-2.5">
                <input
                  type="text"
                  value={transcriptSearch}
                  onChange={(e) => setTranscriptSearch(e.target.value)}
                  placeholder="Search inside transcript…"
                  className="w-full sm:w-80 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0C1324] px-3 py-1.5 text-xs focus:border-[#004AC6] focus:outline-none"
                />
                <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                  {filteredTranscript.map((s, idx) => (
                    <div key={idx} className="flex gap-2.5 text-xs leading-relaxed">
                      <span className="font-mono text-[11px] text-[#004AC6] dark:text-[#93C5FD] shrink-0 tabular-nums">
                        [{formatTimestamp(s.startSec)}]
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">{s.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </details>
          )}
            </>
          )}
        </div>
      </main>

      {/* Saved Library Slide-over Drawer */}
      {savedOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]" onClick={() => setSavedOpen(false)} aria-hidden="true" />
          <aside
            aria-label="Saved study library"
            className="relative z-10 w-full max-w-md h-full bg-white dark:bg-[#0B1221] border-l border-[#E4E7F5] dark:border-slate-800 flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between h-16 px-5 border-b border-[#E4E7F5] dark:border-slate-800">
              <h2 className="font-display text-base text-slate-900 dark:text-white">
                My Study Library ({savedLectures.length})
              </h2>
              <button
                type="button"
                onClick={() => setSavedOpen(false)}
                aria-label="Close library drawer"
                className="p-2 rounded-lg text-slate-500 hover:bg-[#EFF4FF] dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {savedLectures.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  No saved lectures or study packs yet. Click Save after generating study materials.
                </p>
              ) : (
                savedLectures.map((proj) => {
                  const outputCount = Object.keys(proj.studyOutputs ?? proj.outputs ?? {}).length;
                  return (
                    <div
                      key={proj.id}
                      className="rounded-xl border border-[#E4E7F5] dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#10182B] p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {proj.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            {proj.sourceMode === 'topic' ? 'Study by Topic' : proj.channelName} · {outputCount} outputs
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSaved(proj.id)}
                          aria-label={`Delete ${proj.title}`}
                          className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenSaved(proj)}
                        className="w-full rounded-lg bg-[#EFF4FF] dark:bg-[#162138] hover:bg-[#004AC6] hover:text-white text-[#004AC6] dark:text-[#93C5FD] py-1.5 text-xs font-semibold transition-colors"
                      >
                        Open Study Pack
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
