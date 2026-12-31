import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  CalendarCheck2,
  Check,
  ChevronDown,
  ClipboardCheck,
  FilePenLine,
  FileSpreadsheet,
  FileText,
  Gauge,
  GraduationCap,
  Layers,
  Mic,
  MicOff,
  Network,
  Plus,
  Square,
  StickyNote,
  Upload,
  X,
} from 'lucide-react';
import type {
  ChatAttachment,
  ImageQuotaStatus,
  Language,
  SolverMode,
  ToolLaunchPayload,
} from '../types';
import {
  formatFileSize,
  getSolverMode,
  SOLVER_MODES,
  validateAttachmentFile,
} from '../utils/chatHelpers';
import { getUiStrings } from '../utils/i18n';
import {
  buildToolkitUsageDisplay,
  MAX_DAILY_TOOLKIT_REQUESTS,
  MAX_SELECTED_TOOLS,
  MAX_TOOLS_ERROR_MESSAGE,
  MAX_TOOLS_ERROR_MESSAGE_HI,
  TOOLKIT_CATALOG,
  type ToolkitCatalogId,
} from '../utils/toolkitSelection';

interface SpeechRecognitionResultLike {
  results: {
    length: number;
    [idx: number]: {
      isFinal: boolean;
      [idx: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionResultLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isGenerating: boolean;
  mode: SolverMode;
  onModeChange: (mode: SolverMode) => void;
  language: Language;
  voiceEnabled: boolean;
  attachment: ChatAttachment | null;
  onAttach: (attachment: ChatAttachment | null) => void;
  onOpenTool: (payload: ToolLaunchPayload) => void;
  onOpenHandwrittenStudio?: () => void;
  selectedToolkitTools?: ToolkitCatalogId[];
  onToggleToolkitTool?: (toolId: ToolkitCatalogId) => void;
  onRemoveToolkitTool?: (toolId: ToolkitCatalogId) => void;
  onClearToolkitTools?: () => void;
  toolkitSelectionError?: string | null;
  onDismissToolkitError?: () => void;
  openToolkitPanelTick?: number;
  imageQuota: ImageQuotaStatus | null;
  isSignedIn: boolean;
  studentToolsRequireLogin: boolean;
  autoFocus?: boolean;
  size?: 'hero' | 'compact';
}

const TOOLKIT_ICONS: Record<ToolkitCatalogId, typeof BookOpen> = {
  'short-notes': BookOpen,
  'assignment-builder': FilePenLine,
  handwritten: FileText,
  'sticky-notes': StickyNote,
  mindmap: Network,
  flashcards: Layers,
  quiz: ClipboardCheck,
  'question-paper': FileSpreadsheet,
  'study-planner': CalendarCheck2,
};

const PANEL_TOOL_ORDER: ReadonlyArray<{
  id: ToolkitCatalogId;
  labelEn: string;
  labelHi: string;
}> = [
  { id: 'short-notes', labelEn: 'Short Notes', labelHi: 'शॉर्ट नोट्स' },
  { id: 'assignment-builder', labelEn: 'Assignment Notes', labelHi: 'असाइनमेंट नोट्स' },
  { id: 'handwritten', labelEn: 'Handwritten Notes', labelHi: 'हस्तलिखित नोट्स' },
  { id: 'sticky-notes', labelEn: 'Sticky Notes', labelHi: 'स्टिकी नोट्स' },
  { id: 'mindmap', labelEn: 'Mind Map', labelHi: 'माइंड मैप' },
  { id: 'flashcards', labelEn: 'Smart Flashcards', labelHi: 'स्मार्ट फ़्लैशकार्ड' },
  { id: 'quiz', labelEn: 'Quiz Generator', labelHi: 'क्विज़ जनरेटर' },
  { id: 'question-paper', labelEn: 'Question Paper Generator', labelHi: 'प्रश्न पत्र जनरेटर' },
  { id: 'study-planner', labelEn: 'Study Planner & Timetable', labelHi: 'स्टडी प्लानर व टाइमटेबल' },
];

const PANEL_TOOL_ITEMS = PANEL_TOOL_ORDER.map((entry) => {
  const meta = TOOLKIT_CATALOG.find((item) => item.id === entry.id);
  return meta ? { ...meta, displayLabelEn: entry.labelEn, displayLabelHi: entry.labelHi } : null;
}).filter((item): item is NonNullable<typeof item> => item !== null);

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  isGenerating,
  mode,
  onModeChange,
  language,
  voiceEnabled,
  attachment,
  onAttach,
  selectedToolkitTools = [],
  onToggleToolkitTool,
  onRemoveToolkitTool,
  onClearToolkitTools,
  toolkitSelectionError = null,
  onDismissToolkitError,
  openToolkitPanelTick = 0,
  imageQuota,
  autoFocus = false,
  size = 'compact',
}: ChatComposerProps) {
  const t = getUiStrings(language);
  const hi = language === 'hi';
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const composerBoxRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localLimitError, setLocalLimitError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [toolkitMenuOpen, setToolkitMenuOpen] = useState(false);
  const [panelMaxHeight, setPanelMaxHeight] = useState<number>(380);

  const currentMode = getSolverMode(mode);
  const quotaDisplay = buildToolkitUsageDisplay(
    imageQuota?.used ?? 0,
    imageQuota?.limit && imageQuota.limit > 0 ? imageQuota.limit : MAX_DAILY_TOOLKIT_REQUESTS,
    hi ? 'hi' : 'en'
  );
  const activeLimitError = toolkitSelectionError || localLimitError;

  useEffect(() => {
    if (openToolkitPanelTick > 0) {
      setPlusMenuOpen(false);
      setModeMenuOpen(false);
      setToolkitMenuOpen(true);
    }
  }, [openToolkitPanelTick]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxH = size === 'hero' ? 180 : 160;
    el.style.height = `${Math.min(el.scrollHeight, maxH)}px`;
  }, [value, size]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  useLayoutEffect(() => {
    if (!toolkitMenuOpen) return;
    const updateMaxHeight = () => {
      const box = composerBoxRef.current;
      if (!box) return;
      const topSpace = box.getBoundingClientRect().top - 78;
      setPanelMaxHeight(Math.max(180, Math.min(440, Math.floor(topSpace))));
    };
    updateMaxHeight();
    window.addEventListener('resize', updateMaxHeight);
    window.addEventListener('scroll', updateMaxHeight, true);
    return () => {
      window.removeEventListener('resize', updateMaxHeight);
      window.removeEventListener('scroll', updateMaxHeight, true);
    };
  }, [toolkitMenuOpen, selectedToolkitTools.length, activeLimitError, attachment]);

  useEffect(() => {
    if (!plusMenuOpen && !modeMenuOpen && !toolkitMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideControls = controlsRef.current?.contains(target) ?? false;
      const insidePanel = panelRef.current?.contains(target) ?? false;
      if (!insideControls && !insidePanel) {
        setPlusMenuOpen(false);
        setModeMenuOpen(false);
        setToolkitMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlusMenuOpen(false);
        setModeMenuOpen(false);
        setToolkitMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [plusMenuOpen, modeMenuOpen, toolkitMenuOpen]);

  const closeAllMenus = () => {
    setPlusMenuOpen(false);
    setModeMenuOpen(false);
    setToolkitMenuOpen(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = validateAttachmentFile(file);
    if (!validation.ok) {
      setUploadError(validation.error);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setUploadError('Could not read the selected file. Please try again.');
    };
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      if (!base64) {
        setUploadError('Failed to encode attachment. Please pick a different file.');
        return;
      }
      onAttach({
        name: file.name,
        mimeType: file.type,
        size: file.size,
        base64,
        previewUrl: file.type.startsWith('image/') ? dataUrl : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const toggleVoice = () => {
    setUploadError(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setUploadError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = language === 'hi' ? 'hi-IN' : 'en-US';
      rec.interimResults = false;
      rec.continuous = false;

      rec.onresult = (event) => {
        const chunks: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const transcript = event.results[i]?.[0]?.transcript;
          if (transcript) chunks.push(transcript);
        }
        const spoken = chunks.join(' ').trim();
        if (spoken) {
          onChange(value ? `${value} ${spoken}` : spoken);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setUploadError('Microphone permission denied or voice input failed.');
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setUploadError('Unable to start microphone input.');
    }
  };

  const handleToggleToolCard = (toolId: ToolkitCatalogId) => {
    setLocalLimitError(null);
    onDismissToolkitError?.();
    const alreadySelected = selectedToolkitTools.includes(toolId);
    if (!alreadySelected && selectedToolkitTools.length >= MAX_SELECTED_TOOLS) {
      setLocalLimitError(hi ? MAX_TOOLS_ERROR_MESSAGE_HI : MAX_TOOLS_ERROR_MESSAGE);
      return;
    }
    onToggleToolkitTool?.(toolId);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && (value.trim() || attachment)) {
        onSend();
      }
    }
  };

  const canSend = !isGenerating && (value.trim().length > 0 || Boolean(attachment));
  const limitReachedForToolkit = selectedToolkitTools.length > 0 && quotaDisplay.reached;

  return (
    <div ref={composerBoxRef} className="relative w-full">
      {/* Student Toolkit vertical list panel — ALWAYS opens ABOVE the entire composer stack (chips, alerts & input) */}
      {toolkitMenuOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Student Toolkit selector panel"
          data-testid="composer-toolkit-panel"
          style={{ maxHeight: `${panelMaxHeight}px` }}
          className="absolute bottom-full mb-2 left-0 right-0 sm:right-auto sm:w-[400px] md:w-[430px] z-50 flex flex-col rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#10182B] shadow-2xl animate-pop-in overflow-hidden"
        >
          {/* Pinned panel header with X/4 Selected + Daily AI Requests */}
          <div className="shrink-0 px-4 py-2.5 border-b border-[#EEF1FA] dark:border-slate-800 bg-[#F7F6FE] dark:bg-[#131C30] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs sm:text-sm text-slate-900 dark:text-white">
                {hi ? 'स्टूडेंट टूलकिट (अधिकतम 4)' : 'Student Toolkit (Select up to 4)'}
              </span>
              <div className="flex items-center gap-2">
                <span
                  data-testid="toolkit-panel-selected-count"
                  className="rounded-lg bg-[#EFF5FF] dark:bg-blue-500/20 px-2 py-0.5 text-[11px] font-semibold text-[#004AC6] dark:text-[#93C5FD] tabular-nums"
                >
                  {selectedToolkitTools.length}/{MAX_SELECTED_TOOLS} {hi ? 'चयनित' : 'Selected'}
                </span>
                <button
                  type="button"
                  onClick={() => setToolkitMenuOpen(false)}
                  aria-label="Close toolkit panel"
                  className="rounded-md p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
              <Gauge className={`h-3.5 w-3.5 shrink-0 ${quotaDisplay.reached ? 'text-rose-500' : 'text-[#004AC6] dark:text-[#60A5FA]'}`} />
              <span className="font-semibold">{quotaDisplay.usedLabel}</span>
              <span aria-hidden="true">·</span>
              <span className={quotaDisplay.reached ? 'text-rose-600 dark:text-rose-300 font-semibold' : ''}>
                {quotaDisplay.remainingLabel}
              </span>
            </div>
          </div>

          {/* Vertical line-by-line tool list with smooth internal scrolling */}
          <div
            data-testid="composer-toolkit-list"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col divide-y divide-[#EEF1FA] dark:divide-slate-800"
          >
            {PANEL_TOOL_ITEMS.map((item) => {
              const Icon = TOOLKIT_ICONS[item.id];
              const isSelected = selectedToolkitTools.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  data-testid={`toolkit-panel-item-${item.id}`}
                  onClick={() => handleToggleToolCard(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors shrink-0 ${
                    isSelected
                      ? 'bg-[#EFF5FF] dark:bg-blue-500/15'
                      : 'hover:bg-[#F7F6FE] dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${item.accentClass}`}>
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-[13px] font-semibold truncate ${
                        isSelected
                          ? 'text-[#004AC6] dark:text-[#93C5FD]'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {hi ? item.displayLabelHi : item.displayLabelEn}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {hi ? item.descriptionHi : item.description}
                    </div>
                  </div>
                  <span
                    className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#004AC6] border-[#004AC6] text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900/50'
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pinned footer */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2 border-t border-[#EEF1FA] dark:border-slate-800 bg-[#FAF9FF] dark:bg-[#131C30]">
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {hi ? 'चयन के बाद चैट में लिखकर भेजें।' : 'Select up to 4 tools, then send your message in chat.'}
            </span>
            <button
              type="button"
              onClick={() => setToolkitMenuOpen(false)}
              className="rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1 text-[11px] font-semibold shrink-0"
            >
              {hi ? 'हो गया' : 'Done'}
            </button>
          </div>
        </div>
      )}

      <div className="w-full space-y-2">
      {uploadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="flex-1">{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Dismiss error"
            className="text-red-500 hover:opacity-80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Daily limit reached banner when tools are active */}
      {limitReachedForToolkit && (
        <div
          role="alert"
          data-testid="composer-daily-limit-banner"
          className="flex items-start gap-2.5 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          <div>
            <div className="font-bold">{quotaDisplay.limitTitle}</div>
            <div>{quotaDisplay.limitBody}</div>
          </div>
        </div>
      )}

      {/* Selected Student Toolkit chips ABOVE the message input area */}
      {selectedToolkitTools.length > 0 && (
        <div
          data-testid="composer-selected-tool-chips"
          className="flex flex-wrap items-center gap-1.5 px-0.5"
        >
          {selectedToolkitTools.map((toolId) => {
            const meta = TOOLKIT_CATALOG.find((item) => item.id === toolId);
            if (!meta) return null;
            const Icon = TOOLKIT_ICONS[toolId];
            return (
              <span
                key={toolId}
                data-testid={`composer-chip-${toolId}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D7FE] dark:border-blue-500/40 bg-[#EFF5FF] dark:bg-blue-500/15 px-2.5 py-1 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD] shadow-sm"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{hi ? meta.shortNameHi : meta.shortName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLocalLimitError(null);
                    onDismissToolkitError?.();
                    onRemoveToolkitTool?.(toolId);
                  }}
                  aria-label={`Remove ${meta.shortName}`}
                  data-testid={`composer-remove-chip-${toolId}`}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-[#DCE9FF] dark:hover:bg-blue-500/30 transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums px-1">
            {selectedToolkitTools.length}/{MAX_SELECTED_TOOLS}
          </span>
          {onClearToolkitTools && (
            <button
              type="button"
              onClick={() => {
                setLocalLimitError(null);
                onDismissToolkitError?.();
                onClearToolkitTools();
              }}
              className="text-[11px] font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-300 underline-offset-2 hover:underline ml-auto"
            >
              {hi ? 'सभी हटाएँ' : 'Clear all'}
            </button>
          )}
        </div>
      )}

      {/* Blocking warning if user tries to pick a 5th tool */}
      {activeLimitError && (
        <div
          role="alert"
          data-testid="composer-max-limit-error"
          className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{activeLimitError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLocalLimitError(null);
              onDismissToolkitError?.();
            }}
            aria-label="Dismiss limit warning"
            className="text-amber-700 dark:text-amber-300 hover:opacity-80 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="relative rounded-2xl bg-white dark:bg-[#10182B] border border-[#DCE2F3] dark:border-slate-700/80 cloud-card focus-within:border-[#004AC6]/45 focus-within:ring-2 focus-within:ring-[#004AC6]/10 transition-all">
        {/* Attachment preview strip */}
        {attachment && (
          <div className="flex items-center gap-3 px-4 pt-3 pb-1">
            <div className="flex items-center gap-2.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F4F7FF] dark:bg-[#17223B] p-1.5 pr-3 max-w-full">
              {attachment.previewUrl ? (
                <img
                  src={attachment.previewUrl}
                  alt={attachment.name}
                  className="h-10 w-10 rounded-lg object-cover shrink-0"
                />
              ) : (
                <div className="h-10 w-10 rounded-lg bg-[#EBF2FF] text-[#004AC6] dark:bg-[#1D4ED8]/25 dark:text-[#93C5FD] flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100 max-w-[200px]">
                  {attachment.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatFileSize(attachment.size)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAttach(null)}
                aria-label={`Remove ${attachment.name}`}
                className="ml-1 p-1 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-700/70"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Multiline input */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={size === 'hero' ? 2 : 1}
          autoFocus={autoFocus}
          disabled={isGenerating}
          placeholder={
            isListening
              ? t.listening
              : selectedToolkitTools.length > 0
                ? hi
                  ? 'अपना विषय या निर्देश लिखें (जैसे: कक्षा 10 जीव विज्ञान – प्रकाश संश्लेषण के नोट्स बनाएँ)...'
                  : 'Describe what to generate with your selected tools (e.g., Create 6 sticky notes for the French Revolution)...'
                : t.composerPlaceholder
          }
          aria-label="Message Your AI"
          className={`w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:opacity-60 ${
            size === 'hero' ? 'min-h-[76px]' : 'min-h-[46px]'
          }`}
        />

        {/* Controls row */}
        <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
          <div ref={controlsRef} className="flex items-center gap-1 min-w-0 flex-wrap sm:flex-nowrap">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Plus (+) menu — strictly SEPARATE from Student Toolkit tools */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !plusMenuOpen;
                  closeAllMenus();
                  setPlusMenuOpen(next);
                }}
                disabled={isGenerating}
                aria-expanded={plusMenuOpen}
                aria-label="Attach file"
                title={hi ? 'फ़ाइल जोड़ें' : 'Attach file (Image or PDF)'}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-all disabled:opacity-40 shrink-0 ${
                  plusMenuOpen
                    ? 'bg-[#004AC6] text-white rotate-45 shadow-sm'
                    : 'bg-[#F0F4FF] dark:bg-slate-800 text-[#004AC6] dark:text-[#93C5FD] hover:bg-[#E1EBFF] dark:hover:bg-slate-700'
                }`}
              >
                <Plus className="h-[18px] w-[18px]" strokeWidth={2.3} />
              </button>

              {plusMenuOpen && (
                <div
                  role="menu"
                  aria-label="Attachment options"
                  className="absolute bottom-full left-0 mb-2 z-30 w-64 rounded-2xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] p-1.5 shadow-2xl animate-pop-in"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPlusMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#F4F7FF] dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <span className="h-8 w-8 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <Upload className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {hi ? 'फ़ाइल अपलोड करें' : 'Upload File'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        PNG, JPEG, WebP, GIF, PDF
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {voiceEnabled && (
              <button
                type="button"
                onClick={toggleVoice}
                disabled={isGenerating}
                aria-label={isListening ? 'Stop voice input' : t.voiceInput}
                title={isListening ? 'Stop listening' : t.voiceInput}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors disabled:opacity-40 shrink-0 ${
                  isListening
                    ? 'bg-red-500/15 text-red-500'
                    : 'text-slate-500 dark:text-slate-400 hover:text-[#004AC6] dark:hover:text-white hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-[18px] w-[18px]" />
                ) : (
                  <Mic className="h-[18px] w-[18px]" />
                )}
              </button>
            )}

            {/* Mode switcher (General Question / Math / Science / Coding / etc.) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !modeMenuOpen;
                  closeAllMenus();
                  setModeMenuOpen(next);
                }}
                disabled={isGenerating}
                aria-expanded={modeMenuOpen}
                aria-label="Select AI solver mode"
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#004AC6] hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <span>{hi ? currentMode.shortHi : currentMode.shortEn}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              </button>

              {modeMenuOpen && (
                <div className="absolute bottom-full left-0 mb-2 z-30 w-56 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] p-1.5 shadow-xl animate-pop-in">
                  {SOLVER_MODES.map((m) => {
                    const active = m.id === mode;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onModeChange(m.id);
                          setModeMenuOpen(false);
                        }}
                        className={`w-full text-left rounded-lg px-3 py-2 text-xs transition-colors ${
                          active
                            ? 'bg-[#EBF2FF] text-[#004AC6] dark:bg-[#1D4ED8]/25 dark:text-[#93C5FD] font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-[#F4F7FF] dark:hover:bg-slate-800/80'
                        }`}
                      >
                        {hi ? m.titleHi : m.titleEn}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Inline Student Toolkit Tool Selector Panel (directly inside chatbot) */}
            <div className="relative">
              <button
                type="button"
                data-testid="composer-toolkit-btn"
                onClick={() => {
                  const next = !toolkitMenuOpen;
                  closeAllMenus();
                  setToolkitMenuOpen(next);
                }}
                disabled={isGenerating}
                aria-expanded={toolkitMenuOpen}
                aria-label="Open Student Toolkit selector"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                  selectedToolkitTools.length > 0 || toolkitMenuOpen
                    ? 'border-[#004AC6] bg-[#EFF5FF] text-[#004AC6] dark:bg-blue-500/20 dark:text-[#93C5FD] dark:border-blue-400/60'
                    : 'border-[#DCE2F3] dark:border-slate-700/80 bg-[#F7FAFF] dark:bg-[#152038] text-[#004AC6] dark:text-[#93C5FD] hover:bg-[#EBF2FF] dark:hover:bg-[#1B2B4B]'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                <span>{hi ? 'स्टूडेंट टूलकिट' : 'Student Toolkit'}</span>
                {selectedToolkitTools.length > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#004AC6] text-white px-1 text-[10px] font-bold tabular-nums">
                    {selectedToolkitTools.length}
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 opacity-75" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline text-[11px] text-slate-400 dark:text-slate-500">
              Shift + Enter
            </span>
            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                aria-label={t.stop}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3.5 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>{t.stop}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend || limitReachedForToolkit}
                aria-label={t.send}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white shadow-sm shadow-[#004AC6]/25 transition-all disabled:opacity-35 disabled:shadow-none disabled:hover:bg-[#004AC6] shrink-0"
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.4} />
              </button>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
