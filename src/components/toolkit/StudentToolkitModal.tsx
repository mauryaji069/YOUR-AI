import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CalendarCheck2,
  Check,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  Network,
  PenTool,
  Search,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';
import type { ImageQuotaStatus, Language, StudentToolId, ToolLaunchPayload } from '../../types';
import type { AccessPolicy } from '../../utils/accessPolicy';
import { getAuthHeaders } from '../../utils/apiAuth';
import { getStudyAidDisclaimer } from '../../utils/i18n';
import { STUDENT_LEVELS, type StudentLevel, type StudyMedium } from '../../utils/studyScope';
import {
  filterToolkitCatalog,
  MAX_SELECTED_TOOLS,
  MAX_TOOLS_ERROR_MESSAGE,
  MAX_TOOLS_ERROR_MESSAGE_HI,
  toggleToolkitSelection,
  TOOLKIT_BATCH_TOOL_IDS,
  TOOLKIT_CATALOG,
  type ToolkitCatalogId,
  type ToolkitCatalogItem,
} from '../../utils/toolkitSelection';
import { BatchResultsView } from './BatchResultsView';
import { FlashcardTool } from './FlashcardTool';
import { HandwrittenNotesTool } from './HandwrittenNotesTool';
import { MindMapTool } from './MindMapTool';
import { QuestionPaperTool } from './QuestionPaperTool';
import { QuizTool } from './QuizTool';
import { ShortNotesTool } from './ShortNotesTool';
import { StickyNotesTool } from './StickyNotesTool';
import { StudyPlannerTool } from './StudyPlannerTool';
import { ToolkitLimitReachedBanner, ToolkitQuotaChip } from './ToolkitQuotaBanner';

interface StudentToolkitModalProps {
  open: boolean;
  onClose: () => void;
  activeTool: StudentToolId;
  onSelectTool: (tool: StudentToolId) => void;
  launchPayload?: ToolLaunchPayload | null;
  language: Language;
  uid: string | null;
  isSignedIn: boolean;
  accessPolicy: AccessPolicy;
  onRequireLogin: (tool?: StudentToolId) => void;
  quota: ImageQuotaStatus | null;
  onQuotaUpdate: (q: ImageQuotaStatus) => void;
  onSendToChat?: (text: string) => void;
  medium?: StudyMedium;
  studentLevel?: StudentLevel;
  onMediumChange?: (m: StudyMedium) => void;
  onLevelChange?: (l: StudentLevel) => void;
  onOpenAssignmentBuilder?: () => void;
}

const TOOL_ICONS: Record<ToolkitCatalogId, typeof BookOpen> = {
  'short-notes': BookOpen,
  'assignment-builder': PenTool,
  'sticky-notes': StickyNote,
  mindmap: Network,
  flashcards: Layers,
  quiz: ClipboardCheck,
  'question-paper': FileSpreadsheet,
  'study-planner': CalendarCheck2,
  handwritten: FileText,
};

const TOOL_ACCENTS: Record<ToolkitCatalogId, string> = {
  'short-notes': 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
  'assignment-builder': 'bg-blue-50 text-[#004AC6] dark:bg-blue-500/20 dark:text-[#93C5FD]',
  'sticky-notes': 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  mindmap: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  flashcards: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
  quiz: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
  'question-paper': 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  'study-planner': 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300',
  handwritten: 'bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300',
};

const BATCH_SET = new Set<ToolkitCatalogId>(TOOLKIT_BATCH_TOOL_IDS);

export function StudentToolkitModal({
  open,
  onClose,
  activeTool,
  onSelectTool,
  launchPayload,
  language,
  uid,
  isSignedIn,
  accessPolicy,
  onRequireLogin,
  quota,
  onQuotaUpdate,
  onSendToChat,
  medium,
  studentLevel = 'Class 9–10',
  onMediumChange,
  onLevelChange,
  onOpenAssignmentBuilder,
}: StudentToolkitModalProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const hi = effectiveMedium === 'hi';

  const [workspaceMode, setWorkspaceMode] = useState<'hub' | 'single'>('hub');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTools, setSelectedTools] = useState<ToolkitCatalogId[]>([]);
  const [selectionError, setSelectionError] = useState<string | null>(null);

  const [promptInput, setPromptInput] = useState('');
  const [batchDifficulty, setBatchDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [batchMarks, setBatchMarks] = useState(40);
  const [isBatchLoading, setIsBatchLoading] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchOutput, setBatchOutput] = useState<{
    topic: string;
    tools: ToolkitCatalogId[];
    results: Record<string, Record<string, unknown>>;
    errors: Record<string, string>;
  } | null>(null);

  const isLimitReached = Boolean(quota && quota.remaining <= 0);

  // Sync modal mode when launched directly into a specific tool
  useEffect(() => {
    if (!open) return;
    if (activeTool === 'intro') {
      setWorkspaceMode('hub');
    } else if (launchPayload?.tool && launchPayload.tool !== 'intro') {
      setWorkspaceMode('single');
    }
  }, [open, activeTool, launchPayload]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredTools = useMemo(() => filterToolkitCatalog(searchQuery), [searchQuery]);

  const selectedBatchTools = useMemo(
    () => selectedTools.filter((id) => BATCH_SET.has(id)),
    [selectedTools]
  );
  const selectedStandaloneTools = useMemo(
    () => selectedTools.filter((id) => !BATCH_SET.has(id)),
    [selectedTools]
  );

  const toolRequiresLogin = (id: StudentToolId): boolean => {
    if (id === 'handwritten' || id === 'intro') return false;
    return accessPolicy.studentToolsRequireLogin && !isSignedIn;
  };

  if (!open) return null;

  const handleToggleSelect = (tool: ToolkitCatalogItem) => {
    setSelectionError(null);
    const result = toggleToolkitSelection(selectedTools, tool.id);
    if (result.limitError) {
      setSelectionError(hi ? MAX_TOOLS_ERROR_MESSAGE_HI : MAX_TOOLS_ERROR_MESSAGE);
      return;
    }
    setSelectedTools(result.next);
  };

  const handleRemoveChip = (toolId: ToolkitCatalogId) => {
    setSelectionError(null);
    setSelectedTools((prev) => prev.filter((id) => id !== toolId));
  };

  const handleOpenWorkspace = (tool: ToolkitCatalogItem) => {
    if (tool.id === 'assignment-builder') {
      if (onOpenAssignmentBuilder) onOpenAssignmentBuilder();
      return;
    }
    if (toolRequiresLogin(tool.id)) {
      onRequireLogin(tool.id);
      return;
    }
    onSelectTool(tool.id as StudentToolId);
    setWorkspaceMode('single');
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchError(null);
    setSelectionError(null);

    if (selectedTools.length === 0) {
      setBatchError(
        hi
          ? 'कृपया पहले कम से कम 1 टूल चुनें (अधिकतम 4)।'
          : 'Please select at least 1 tool first (up to 4).'
      );
      return;
    }

    // If user selected only a dedicated studio tool, jump directly into it with their prompt!
    if (selectedBatchTools.length === 0 && selectedStandaloneTools.length === 1) {
      const targetId = selectedStandaloneTools[0];
      const def = TOOLKIT_CATALOG.find((t) => t.id === targetId);
      if (def) handleOpenWorkspace(def);
      return;
    }

    if (selectedBatchTools.length === 0) {
      setBatchError(
        hi
          ? 'चुने गए टूल्स (हस्तलिखित नोट्स / स्टडी प्लानर / असाइनमेंट बिल्डर) के लिए "ओपन वर्कस्पेस" चुनें।'
          : 'Selected tools open in their dedicated workspace. Click "Open Workspace" on a card below to continue.'
      );
      return;
    }

    if (selectedBatchTools.some((id) => toolRequiresLogin(id as StudentToolId))) {
      onRequireLogin(selectedBatchTools[0] as StudentToolId);
      return;
    }

    const cleanTopic = promptInput.trim();
    if (!cleanTopic) {
      setBatchError(
        hi
          ? 'कृपया विषय, अध्याय या प्रॉम्प्ट लिखें।'
          : 'Please enter a topic, chapter, or prompt to generate study materials.'
      );
      return;
    }

    if (isLimitReached) {
      return;
    }

    setIsBatchLoading(true);
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/student/toolkit-batch', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tools: selectedBatchTools,
          topic: cleanTopic,
          prompt: cleanTopic,
          level: studentLevel,
          studentClass: studentLevel,
          subject: cleanTopic.slice(0, 60),
          medium: effectiveMedium,
          language: effectiveMedium === 'hi' ? 'hi' : 'en',
          difficulty: batchDifficulty,
          totalMarks: batchMarks,
          count: 8,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        tools?: ToolkitCatalogId[];
        results?: Record<string, Record<string, unknown>>;
        errors?: Record<string, string>;
        quota?: ImageQuotaStatus;
        error?: string;
        code?: string;
      };
      if (json.quota && typeof json.quota.remaining === 'number') {
        onQuotaUpdate(json.quota);
      }
      if (res.status === 401 || json.code === 'AUTH_REQUIRED') {
        onRequireLogin(selectedBatchTools[0] as StudentToolId);
        setBatchError(json.error || (hi ? 'कृपया पहले साइन-इन करें।' : 'Please sign in to generate study materials.'));
        return;
      }
      if (!res.ok || !json.results || Object.keys(json.results).length === 0) {
        throw new Error(json.error || 'Could not generate selected study materials.');
      }
      setBatchOutput({
        topic: cleanTopic,
        tools: json.tools ?? selectedBatchTools,
        results: json.results,
        errors: json.errors ?? {},
      });
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Unable to generate study materials.');
    } finally {
      setIsBatchLoading(false);
    }
  };

  const singleToolMeta = TOOLKIT_CATALOG.find((t) => t.id === activeTool);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Student Toolkit"
      data-testid="student-toolkit-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-2 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-6xl h-[94vh] flex flex-col rounded-3xl border border-[#DCE2F3] dark:border-slate-700/80 bg-[#F7F6FE] dark:bg-[#0B1221] shadow-2xl overflow-hidden">
        {/* Top Bar: Heading + Level + Language + X/4 Selected + Daily AI Usage + Close */}
        <header className="flex flex-col gap-2.5 px-4 sm:px-6 py-3 border-b border-[#E3E0F5] dark:border-slate-800 bg-white dark:bg-[#0F172A] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {workspaceMode === 'single' ? (
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceMode('hub');
                    onSelectTool('intro');
                  }}
                  aria-label="Back to Student Toolkit"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F6FE] dark:bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD] hover:bg-[#EFF4FF] transition-colors shrink-0"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{hi ? 'सभी टूल्स' : 'All Tools'}</span>
                </button>
              ) : (
                <div className="h-9 w-9 rounded-xl bg-[#004AC6] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#004AC6]/25">
                  <GraduationCap className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg text-slate-900 dark:text-white leading-tight truncate">
                  {workspaceMode === 'single' && singleToolMeta
                    ? hi
                      ? singleToolMeta.nameHi
                      : singleToolMeta.name
                    : hi
                      ? 'स्टूडेंट टूलकिट'
                      : 'Student Toolkit'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {workspaceMode === 'single' && singleToolMeta
                    ? hi
                      ? singleToolMeta.descriptionHi
                      : singleToolMeta.description
                    : hi
                      ? 'एक प्रॉम्प्ट से अधिकतम 4 स्टडी टूल्स एक साथ बनाएँ'
                      : 'Select up to 4 tools & generate together in one request'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Student Toolkit"
              className="p-2 -mr-1 -mt-0.5 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-[#EFF4FF] dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onLevelChange && (
              <select
                value={studentLevel}
                onChange={(e) => onLevelChange(e.target.value as StudentLevel)}
                aria-label="Select student level"
                data-testid="toolkit-level-select"
                className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F6FE] dark:bg-[#131C30] px-2.5 py-1.5 text-[11px] font-medium text-slate-800 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
              >
                {STUDENT_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            )}

            {onMediumChange && (
              <div
                role="group"
                aria-label="Language selector"
                className="inline-flex rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F6FE] dark:bg-[#131C30] p-0.5 text-[11px] font-semibold"
              >
                {(
                  [
                    { id: 'en' as const, label: 'English' },
                    { id: 'hi' as const, label: 'हिंदी' },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onMediumChange(opt.id)}
                    aria-pressed={effectiveMedium === opt.id}
                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                      effectiveMedium === opt.id
                        ? 'bg-[#004AC6] text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Selected tools live counter (shown in Hub view) */}
            {workspaceMode === 'hub' && (
              <div
                data-testid="toolkit-selected-counter"
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap ${
                  selectedTools.length === MAX_SELECTED_TOOLS
                    ? 'border-[#004AC6] bg-[#EFF5FF] text-[#004AC6] dark:bg-blue-500/20 dark:text-[#93C5FD]'
                    : 'border-[#DCE2F3] dark:border-slate-700 bg-[#F7F6FE] dark:bg-[#131C30] text-slate-700 dark:text-slate-200'
                }`}
              >
                {selectedTools.length}/{MAX_SELECTED_TOOLS} {hi ? 'चयनित' : 'Selected'}
              </div>
            )}

            {/* Global Daily AI Usage Indicator */}
            <ToolkitQuotaChip quota={quota} medium={effectiveMedium} />
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
          {/* Global Daily Limit Reached Banner */}
          <ToolkitLimitReachedBanner quota={quota} medium={effectiveMedium} />

          {workspaceMode === 'hub' ? (
            <>
              {/* Unified Multi-Tool Prompt & Selected Chips Bar */}
              <section
                aria-label="Unified study material generator"
                className="rounded-2xl border border-[#DCD8F4] dark:border-slate-700/90 bg-white dark:bg-[#0F172A] p-4 shadow-sm space-y-3"
              >
                {/* Selected Tool Chips directly near input bar */}
                <div className="flex flex-wrap items-center gap-2 min-h-[28px]" data-testid="toolkit-selected-chips">
                  {selectedTools.length === 0 ? (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {hi
                        ? 'नीचे कार्ड पर क्लिक करके अधिकतम 4 स्टडी टूल्स चुनें।'
                        : `Click up to ${MAX_SELECTED_TOOLS} tool cards below to combine them in one prompt.`}
                    </span>
                  ) : (
                    selectedTools.map((id) => {
                      const def = TOOLKIT_CATALOG.find((t) => t.id === id);
                      if (!def) return null;
                      const Icon = TOOL_ICONS[id];
                      return (
                        <span
                          key={id}
                          data-testid={`selected-chip-${id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D7FE] dark:border-blue-500/40 bg-[#EFF5FF] dark:bg-blue-500/15 px-2.5 py-1 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD]"
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{hi ? def.shortNameHi : def.shortName}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveChip(id)}
                            aria-label={`Remove ${def.name}`}
                            data-testid={`remove-chip-${id}`}
                            className="ml-0.5 rounded-full p-0.5 hover:bg-[#DCE9FF] dark:hover:bg-blue-500/30 transition-colors"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })
                  )}
                  {selectedTools.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTools([]);
                        setSelectionError(null);
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-300 underline-offset-2 hover:underline ml-auto"
                    >
                      {hi ? 'सभी हटाएँ' : 'Clear all'}
                    </button>
                  )}
                </div>

                {selectionError && (
                  <div
                    role="alert"
                    data-testid="toolkit-max-limit-error"
                    className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/35 px-3.5 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center gap-2"
                  >
                    <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{selectionError}</span>
                  </div>
                )}

                <form onSubmit={(e) => void handleBatchSubmit(e)} className="flex flex-col lg:flex-row gap-2.5">
                  <input
                    type="text"
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    data-testid="toolkit-prompt-input"
                    placeholder={
                      hi
                        ? 'अपना विषय, अध्याय या प्रश्न लिखें (जैसे: प्रकाश संश्लेषण, न्यूटन के नियम, भारतीय इतिहास)'
                        : 'Enter your topic, chapter, or prompt (e.g., Photosynthesis, Newton’s Laws, Quadratic Equations)'
                    }
                    className="flex-1 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF9FF] dark:bg-[#131C30] px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#004AC6] focus:bg-white dark:focus:bg-[#162138] focus:outline-none"
                  />

                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    {selectedBatchTools.includes('quiz') || selectedBatchTools.includes('question-paper') ? (
                      <select
                        value={batchDifficulty}
                        onChange={(e) => setBatchDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')}
                        aria-label="Difficulty"
                        className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF9FF] dark:bg-[#131C30] px-3 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                    ) : null}

                    {selectedBatchTools.includes('question-paper') && (
                      <input
                        type="number"
                        min={10}
                        max={100}
                        step={5}
                        value={batchMarks}
                        onChange={(e) => setBatchMarks(Math.max(10, Math.min(100, Number(e.target.value) || 40)))}
                        aria-label="Total Marks"
                        title="Total Marks"
                        className="w-20 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#FAF9FF] dark:bg-[#131C30] px-2.5 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
                      />
                    )}

                    <button
                      type="submit"
                      data-testid="toolkit-generate-btn"
                      disabled={isBatchLoading || isLimitReached}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] disabled:opacity-55 disabled:cursor-not-allowed text-white px-5 py-2.5 text-sm font-semibold shadow-sm shadow-[#004AC6]/25 transition-colors whitespace-nowrap flex-1 sm:flex-initial"
                    >
                      {isBatchLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>{hi ? 'बन रहा है...' : 'Generating...'}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {selectedBatchTools.length > 1
                              ? hi
                                ? `सभी बनाएँ (${selectedBatchTools.length})`
                                : `Generate All (${selectedBatchTools.length})`
                              : hi
                                ? 'स्टडी मटेरियल बनाएँ'
                                : 'Generate'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {batchError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-950/35 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{batchError}</span>
                  </div>
                )}

                {selectedStandaloneTools.length > 0 && selectedBatchTools.length > 0 && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'नोट: स्टडी प्लानर, हस्तलिखित नोट्स और असाइनमेंट नोट्स बिल्डर अपने समर्पित वर्कस्पेस में खुलते हैं। बैच जेनरेशन चुने गए त्वरित टूल्स को 1 अनुरोध में एक साथ बनाता है।'
                      : 'Note: Dedicated studio tools (Handwritten Notes, Study Planner, Assignment Notes Builder) open via "Open Workspace" on their cards. Batch Generate runs all quick tools together in 1 request.'}
                  </p>
                )}
              </section>

              {/* Multi-Tool Generated Output Cards */}
              {batchOutput && (
                <section aria-label="Generated study materials" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm sm:text-base text-slate-900 dark:text-white">
                      {hi ? 'तैयार अध्ययन सामग्री' : 'Generated Study Materials'} — {batchOutput.topic}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setBatchOutput(null)}
                      className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      {hi ? 'परिणाम साफ करें' : 'Clear results'}
                    </button>
                  </div>
                  <BatchResultsView
                    tools={batchOutput.tools}
                    results={batchOutput.results}
                    errors={batchOutput.errors}
                    medium={effectiveMedium}
                    topic={batchOutput.topic}
                  />
                </section>
              )}

              {/* Search Bar + 9 Tool Cards Grid */}
              <section aria-label="Available student tools" className="space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <h3 className="font-display text-sm sm:text-base text-slate-900 dark:text-white">
                    {hi ? 'अध्ययन टूल्स चुनें' : 'Choose Study Tools'}
                  </h3>
                  <label className="relative w-full sm:w-72 block">
                    <span className="sr-only">Search tools</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      data-testid="toolkit-search-input"
                      placeholder={hi ? 'टूल खोजें...' : 'Search tools...'}
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#004AC6] focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear tool search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </label>
                </div>

                {filteredTools.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white/70 dark:bg-[#0F172A]/60 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    {hi ? 'इस खोज के लिए कोई टूल नहीं मिला।' : 'No matching tools found. Try another keyword.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {filteredTools.map((tool) => {
                      const Icon = TOOL_ICONS[tool.id];
                      const isSelected = selectedTools.includes(tool.id);
                      const locked = toolRequiresLogin(tool.id as StudentToolId);
                      return (
                        <div
                          key={tool.id}
                          data-testid={`toolkit-card-${tool.id}`}
                          className={`group flex flex-col rounded-2xl border p-4 transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#004AC6] bg-[#F2F6FF] dark:bg-[#132240] shadow-md shadow-[#004AC6]/10'
                              : 'border-[#E0DDF3] dark:border-slate-700/80 bg-white dark:bg-[#0F172A] hover:border-[#004AC6]/55 hover:shadow-sm'
                          }`}
                          onClick={() => handleToggleSelect(tool)}
                          role="checkbox"
                          aria-checked={isSelected}
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleToggleSelect(tool);
                            }
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${TOOL_ACCENTS[tool.id]}`}>
                              <Icon className="h-5 w-5" />
                            </div>
                            <div className="flex items-center gap-1.5">
                              {locked && <Lock className="h-3.5 w-3.5 text-slate-400" aria-label="Sign in required" />}
                              <span
                                className={`h-6 w-6 rounded-full border flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? 'border-[#004AC6] bg-[#004AC6] text-white'
                                    : 'border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-[#131C30] text-transparent group-hover:border-[#004AC6]/60'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </div>

                          <h4 className="mt-3 font-display text-[15px] text-slate-900 dark:text-white leading-snug">
                            {hi ? tool.nameHi : tool.name}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 flex-1">
                            {hi ? tool.descriptionHi : tool.description}
                          </p>

                          <div className="mt-3.5 pt-2.5 border-t border-[#EEF0FA] dark:border-slate-800 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {isSelected
                                ? hi
                                  ? 'चयनित'
                                  : 'Selected'
                                : tool.batchSupported
                                  ? hi
                                    ? 'बैच तैयार'
                                    : 'Batch ready'
                                  : hi
                                    ? 'समर्पित स्टूडियो'
                                    : 'Full workspace'}
                            </span>
                            <button
                              type="button"
                              data-testid={`open-workspace-${tool.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenWorkspace(tool);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#004AC6] dark:text-[#93C5FD] hover:bg-[#E7EFFF] dark:hover:bg-blue-500/20 transition-colors"
                            >
                              <span>{hi ? 'वर्कस्पेस खोलें' : 'Open Workspace'}</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          ) : (
            /* Single-Tool Deep Workspace */
            <div className="rounded-2xl border border-[#E0DDF3] dark:border-slate-700/80 bg-white dark:bg-[#0F172A] p-4 sm:p-6 shadow-sm">
              {activeTool === 'short-notes' && (
                <ShortNotesTool
                  language={language}
                  medium={effectiveMedium}
                  studentLevel={studentLevel}
                  initialTopic={launchPayload?.tool === 'short-notes' ? launchPayload.topic : promptInput}
                  initialDetailLevel={launchPayload?.tool === 'short-notes' ? launchPayload.detailLevel : 'short'}
                  onSendToChat={onSendToChat}
                  onRequireLogin={() => onRequireLogin('short-notes')}
                  quota={quota}
                  onQuotaUpdate={onQuotaUpdate}
                />
              )}
              {activeTool === 'sticky-notes' && (
                <StickyNotesTool
                  language={language}
                  medium={effectiveMedium}
                  uid={uid}
                  initialTopic={launchPayload?.tool === 'sticky-notes' ? launchPayload.topic : promptInput}
                  onRequireLogin={() => onRequireLogin('sticky-notes')}
                  quota={quota}
                  onQuotaUpdate={onQuotaUpdate}
                />
              )}
              {activeTool === 'mindmap' && (
                <MindMapTool
                  language={language}
                  medium={effectiveMedium}
                  studentLevel={studentLevel}
                  initialTopic={launchPayload?.tool === 'mindmap' ? launchPayload.topic : promptInput}
                  onRequireLogin={() => onRequireLogin('mindmap')}
                  quota={quota}
                  onQuotaUpdate={onQuotaUpdate}
                />
              )}
              {activeTool === 'flashcards' && (
                <FlashcardTool
                  language={language}
                  medium={effectiveMedium}
                  studentLevel={studentLevel}
                  uid={uid}
                  initialTopic={launchPayload?.tool === 'flashcards' ? launchPayload.topic : promptInput}
                  initialSubject={launchPayload?.tool === 'flashcards' ? launchPayload.subject : ''}
                  onRequireLogin={() => onRequireLogin('flashcards')}
                  quota={quota}
                  onQuotaUpdate={onQuotaUpdate}
                />
              )}
              {activeTool === 'quiz' && (
                <QuizTool
                  language={language}
                  medium={effectiveMedium}
                  studentLevel={studentLevel}
                  initialTopic={launchPayload?.tool === 'quiz' ? launchPayload.topic : promptInput}
                  onRequireLogin={() => onRequireLogin('quiz')}
                  quota={quota}
                  onQuotaUpdate={onQuotaUpdate}
                />
              )}
              {activeTool === 'question-paper' && (
                <QuestionPaperTool
                  language={language}
                  medium={effectiveMedium}
                  initialClass={studentLevel}
                  initialSubject={launchPayload?.tool === 'question-paper' ? launchPayload.subject : 'Science'}
                  initialTopic={launchPayload?.tool === 'question-paper' ? launchPayload.topic : promptInput}
                  onRequireLogin={() => onRequireLogin('question-paper')}
                  quota={quota}
                  onQuotaUpdate={onQuotaUpdate}
                />
              )}
              {activeTool === 'study-planner' && (
                <StudyPlannerTool
                  language={language}
                  medium={effectiveMedium}
                  studentLevel={studentLevel}
                  uid={uid}
                  onRequireLogin={() => onRequireLogin('study-planner')}
                />
              )}
              {activeTool === 'handwritten' && (
                <HandwrittenNotesTool
                  language={language}
                  medium={effectiveMedium}
                  studentLevel={studentLevel}
                  accessPolicy={accessPolicy}
                  initialTopic={launchPayload?.tool === 'handwritten' ? launchPayload.topic : promptInput}
                  onSendToChat={onSendToChat}
                  quota={quota}
                  onQuotaUpdate={onQuotaUpdate}
                />
              )}
            </div>
          )}

          {!(workspaceMode === 'single' && activeTool === 'handwritten') && (
            <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              {getStudyAidDisclaimer(effectiveMedium)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
