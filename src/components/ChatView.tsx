import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Menu,
  Moon,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  ChatAttachment,
  ChatMessage,
  ImageQuotaStatus,
  Language,
  SolverMode,
  ThemeMode,
  ThinkingPhase,
  ToolLaunchPayload,
  TypographyMode,
} from '../types';
import {
  formatConversationExport,
  getSolverMode,
  getSuggestedPrompts,
} from '../utils/chatHelpers';
import { getThinkingLabel, getUiStrings, TYPOGRAPHY_MODES } from '../utils/i18n';
import { formatMathForPlainText } from '../utils/mathFormat';
import { isNearScrollBottom } from '../utils/typographyPrefs';
import {
  STUDY_MEDIUMS,
  type StudentLevel,
  type StudyMedium,
} from '../utils/studyScope';
import { SVG_STUDIO_ENABLED as _SVG_STUDIO_ENABLED } from '../config/features';
import type { InlineToolkitBundle } from '../utils/chatToolkit';
import type { ToolkitCatalogId } from '../utils/toolkitSelection';
import type { VoiceAudioSource } from '../hooks/useVoicePlayer';
import { BrandLogo } from './BrandLogo';
import { ChatComposer } from './ChatComposer';
import { InlineToolkitCards } from './chat/InlineToolkitCards';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatViewProps {
  messages: ChatMessage[];
  conversationTitle: string;
  inputValue: string;
  onInputChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  onRegenerate: () => void;
  onEditMessage: (id: string, newContent: string) => void;
  onClearCurrentChat: () => void;
  isGenerating: boolean;
  thinkingPhase: ThinkingPhase | null;
  mode: SolverMode;
  onModeChange: (m: SolverMode) => void;
  typographyMode: TypographyMode;
  onTypographyModeChange: (t: TypographyMode) => void;
  language: Language;
  onLanguageChange: (l: Language) => void;
  medium?: StudyMedium;
  onMediumChange?: (m: StudyMedium) => void;
  studentLevel?: StudentLevel;
  onStudentLevelChange?: (lvl: StudentLevel) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  voiceEnabled: boolean;
  voiceRate: number;
  onVoiceRateChange?: (rate: number) => void;
  showSuggestedPrompts: boolean;
  attachment: ChatAttachment | null;
  onAttach: (a: ChatAttachment | null) => void;
  onOpenMobileSidebar: () => void;
  onSelectPrompt: (mode: SolverMode, prompt: string) => void;
  speakingMessageId: string | null;
  voicePlaybackStatus: 'idle' | 'loading' | 'playing' | 'paused' | 'error';
  voiceAudioSource?: VoiceAudioSource;
  voiceCanReplay?: boolean;
  onToggleSpeak: (msg: ChatMessage) => void;
  onPauseVoice: () => void;
  onResumeVoice: () => Promise<void>;
  onStopVoice: () => void;
  onReplayVoice?: () => Promise<void>;
  onOpenTool: (payload: ToolLaunchPayload) => void;
  onOpenHandwrittenStudio?: () => void;
  selectedToolkitTools?: ToolkitCatalogId[];
  onToggleToolkitTool?: (toolId: ToolkitCatalogId) => void;
  onRemoveToolkitTool?: (toolId: ToolkitCatalogId) => void;
  onClearToolkitTools?: () => void;
  toolkitSelectionError?: string | null;
  onDismissToolkitError?: () => void;
  openToolkitPanelTick?: number;
  onUpdateToolkitBundle?: (messageId: string, next: InlineToolkitBundle) => void;
  imageQuota: ImageQuotaStatus | null;
  isSignedIn: boolean;
  studentToolsRequireLogin: boolean;
}

export function ChatView({
  messages,
  conversationTitle,
  inputValue,
  onInputChange,
  onSend,
  onStop,
  onRegenerate,
  onEditMessage,
  onClearCurrentChat,
  isGenerating,
  thinkingPhase,
  mode,
  onModeChange,
  typographyMode,
  onTypographyModeChange,
  language,
  onLanguageChange,
  medium,
  onMediumChange,
  studentLevel: _studentLevel = 'Class 9–10',
  onStudentLevelChange: _onStudentLevelChange,
  theme,
  onToggleTheme,
  voiceEnabled,
  voiceRate,
  onVoiceRateChange,
  showSuggestedPrompts,
  attachment,
  onAttach,
  onOpenMobileSidebar,
  onSelectPrompt,
  speakingMessageId,
  voicePlaybackStatus,
  voiceAudioSource,
  voiceCanReplay,
  onToggleSpeak,
  onPauseVoice,
  onResumeVoice,
  onStopVoice,
  onReplayVoice,
  onOpenTool,
  onOpenHandwrittenStudio,
  selectedToolkitTools,
  onToggleToolkitTool,
  onRemoveToolkitTool,
  onClearToolkitTools,
  toolkitSelectionError,
  onDismissToolkitError,
  openToolkitPanelTick,
  onUpdateToolkitBundle,
  imageQuota,
  isSignedIn,
  studentToolsRequireLogin,
}: ChatViewProps) {
  const effectiveMedium: StudyMedium = medium ?? language;
  const t = getUiStrings(effectiveMedium);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const exportRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const isEmpty = messages.length === 0;
  const lastMsgContent = messages[messages.length - 1]?.content ?? '';
  const activeMode = getSolverMode(mode);
  const prompts = getSuggestedPrompts(language);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!exportOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [exportOpen]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    stickToBottomRef.current = isNearScrollBottom(
      el.scrollHeight,
      el.scrollTop,
      el.clientHeight,
      140
    );
  }, []);

  // Smart auto-scroll: follow streaming output only when user is near the bottom
  useEffect(() => {
    if (stickToBottomRef.current) {
      bottomRef.current?.scrollIntoView({
        behavior: isGenerating ? 'auto' : 'smooth',
        block: 'end',
      });
    }
  }, [messages.length, lastMsgContent, isGenerating]);

  // Reset confirmation bar when switching chats or emptying
  useEffect(() => {
    setConfirmClearOpen(false);
    if (!isEmpty) {
      stickToBottomRef.current = true;
    }
  }, [conversationTitle, isEmpty]);

  const handleCopy = async (msg: ChatMessage) => {
    try {
      const textToCopy =
        msg.role === 'assistant' ? formatMathForPlainText(msg.content) : msg.content;
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(msg.id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleExport = (format: 'md' | 'txt' | 'json') => {
    setExportOpen(false);
    const { content, mimeType, extension } = formatConversationExport(
      { title: conversationTitle, mode, language },
      messages,
      format
    );
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (conversationTitle || 'your-ai-chat')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    a.href = url;
    a.download = `${safeName || 'your-ai-chat'}.${extension}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeThinkingText = getThinkingLabel(thinkingPhase ?? 'thinking', language);

  return (
    <div className="flex flex-col h-screen min-w-0 flex-1 cloud-canvas-bg">
      {/* Clean translucent top workspace bar */}
      <header className="flex items-center justify-between gap-3 h-16 px-4 sm:px-6 border-b border-[#E4E7F5]/90 dark:border-slate-800/70 bg-white/80 dark:bg-[#080D1A]/85 backdrop-blur-md shrink-0 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size={28} className="lg:hidden" priority />
            <div className="min-w-0">
              {isEmpty ? (
                <span className="block font-display text-base sm:text-[17px] tracking-tight text-slate-900 dark:text-slate-100 truncate">
                  {t.brandTitle}
                </span>
              ) : (
                <h1 className="font-display text-base sm:text-[17px] tracking-tight text-slate-900 dark:text-slate-100 truncate">
                  {conversationTitle}
                </h1>
              )}
              {!isEmpty && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {language === 'hi' ? activeMode.titleHi : activeMode.titleEn}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Persistent Language Selector [English | हिंदी] */}
          <div
            role="radiogroup"
            aria-label="Language selector"
            data-testid="global-medium-selector"
            className="inline-flex h-9 items-center rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white/85 dark:bg-[#10182B] p-0.5 shrink-0"
          >
            {STUDY_MEDIUMS.map((m) => {
              const active = effectiveMedium === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`medium-btn-${m.id}`}
                  onClick={() => {
                    if (onMediumChange) {
                      onMediumChange(m.id);
                    } else {
                      onLanguageChange(m.id === 'hi' ? 'hi' : 'en');
                    }
                  }}
                  className={`h-8 rounded-lg px-2 sm:px-2.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#004AC6] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#004AC6] dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white/80 dark:bg-[#10182B] text-slate-700 dark:text-slate-300 hover:border-[#004AC6]/40 hover:text-[#004AC6] dark:hover:text-white transition-colors shrink-0"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Clear current chat with inline confirmation */}
          {!isEmpty && !isGenerating && (
            <div className="relative flex items-center">
              {confirmClearOpen ? (
                <div className="flex items-center gap-1 rounded-xl border border-red-200 dark:border-red-500/35 bg-white dark:bg-[#10182B] px-2 py-1 shadow-sm">
                  <span className="hidden sm:inline text-[11px] text-slate-600 dark:text-slate-300 pr-1 whitespace-nowrap">
                    {t.clearChatConfirm}
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(false)}
                    className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClearOpen(false);
                      onClearCurrentChat();
                    }}
                    className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 text-[11px] font-semibold"
                  >
                    {t.confirmClear}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  aria-label={t.clearChat}
                  title={t.clearChat}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white/80 dark:bg-[#10182B] text-slate-600 dark:text-slate-300 hover:border-red-300 hover:text-red-600 dark:hover:text-red-400 transition-colors shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {/* Export dropdown */}
          {!isEmpty && (
            <div ref={exportRef} className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((o) => !o)}
                aria-expanded={exportOpen}
                aria-label="Export conversation"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white/80 dark:bg-[#10182B] px-3 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#004AC6]/40 hover:text-[#004AC6] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.exportChat}</span>
              </button>
              {exportOpen && (
                <div className="absolute right-0 mt-2 z-30 w-44 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] p-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={() => handleExport('md')}
                    className="w-full text-left rounded-lg px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-[#F4F7FF] dark:hover:bg-slate-800/80"
                  >
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('txt')}
                    className="w-full text-left rounded-lg px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-[#F4F7FF] dark:hover:bg-slate-800/80"
                  >
                    Plain Text (.txt)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('json')}
                    className="w-full text-left rounded-lg px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-[#F4F7FF] dark:hover:bg-slate-800/80"
                  >
                    JSON (.json)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main chat canvas */}
      <main
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto"
      >
        {isEmpty ? (
          <div className="min-h-full flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
            <div className="w-full max-w-3xl flex flex-col items-center text-center animate-rise">
              <div className="mb-5 rounded-2xl overflow-hidden shadow-lg shadow-[#004AC6]/12 ring-1 ring-black/10 dark:ring-white/10">
                <BrandLogo size={76} priority className="rounded-none" />
              </div>

              <h1 className="font-display text-3xl sm:text-[44px] tracking-tight text-slate-900 dark:text-white leading-[1.15] [text-wrap:balance]">
                {t.welcomeTitle}
              </h1>
              <p className="mt-3 text-base sm:text-[18px] text-slate-800 dark:text-slate-100 max-w-2xl leading-relaxed [text-wrap:balance]">
                <strong className="font-semibold">{t.welcomeSubtitle}</strong>
              </p>
              <p className="mt-2 text-sm text-[#004AC6] dark:text-[#93C5FD] tracking-wide">
                <em className="italic">{t.tagline}</em>
              </p>

              {/* Typography Mode segmented control */}
              <div
                className="mt-6 inline-flex items-center gap-1 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white/90 dark:bg-[#10182B] p-1 cloud-card"
                role="radiogroup"
                aria-label="Response typography style"
              >
                {TYPOGRAPHY_MODES.map((tm) => {
                  const active = typographyMode === tm.id;
                  return (
                    <button
                      key={tm.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onTypographyModeChange(tm.id)}
                      title={language === 'hi' ? tm.descHi : tm.desc}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[#004AC6] text-white shadow-sm shadow-[#004AC6]/25'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80 hover:text-[#004AC6]'
                      }`}
                    >
                      {language === 'hi' ? tm.labelHi : tm.label}
                    </button>
                  );
                })}
              </div>

              {/* Central Hero Composer */}
              <div className="relative z-20 w-full mt-5 text-left">
                <ChatComposer
                  value={inputValue}
                  onChange={onInputChange}
                  onSend={onSend}
                  onStop={onStop}
                  isGenerating={isGenerating}
                  mode={mode}
                  onModeChange={onModeChange}
                  language={language}
                  voiceEnabled={voiceEnabled}
                  attachment={attachment}
                  onAttach={onAttach}
                  onOpenTool={onOpenTool}
                  onOpenHandwrittenStudio={onOpenHandwrittenStudio}
                  selectedToolkitTools={selectedToolkitTools}
                  onToggleToolkitTool={onToggleToolkitTool}
                  onRemoveToolkitTool={onRemoveToolkitTool}
                  onClearToolkitTools={onClearToolkitTools}
                  toolkitSelectionError={toolkitSelectionError}
                  onDismissToolkitError={onDismissToolkitError}
                  openToolkitPanelTick={openToolkitPanelTick}
                  imageQuota={imageQuota}
                  isSignedIn={isSignedIn}
                  studentToolsRequireLogin={studentToolsRequireLogin}
                  autoFocus
                  size="hero"
                />
              </div>

              {/* Suggested prompt cards */}
              {showSuggestedPrompts && (
                <div className="w-full mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  {prompts.map((item) => {
                    const mInfo = getSolverMode(item.mode);
                    return (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() => onSelectPrompt(item.mode, item.prompt)}
                        className="group rounded-2xl border border-[#E4E7F5] dark:border-slate-800/90 bg-white dark:bg-[#10182B] hover:border-[#004AC6]/45 hover:bg-[#F7FAFF] dark:hover:bg-[#152038] cloud-card p-4 text-left transition-all"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-display text-[15px] text-slate-900 dark:text-slate-100 group-hover:text-[#004AC6] dark:group-hover:text-[#93C5FD] transition-colors">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {language === 'hi' ? mInfo.shortHi : mInfo.shortEn}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                          {item.prompt}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}


              <footer className="mt-6">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.disclaimer}
                </p>
              </footer>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-5 pb-8 space-y-6">
            {/* Compact inline Typography Mode bar during active conversation */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pb-3 border-b border-[#E4E7F5]/80 dark:border-slate-800/70">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.typographyLabel}:
              </span>
              <div
                className="inline-flex items-center gap-1 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white/90 dark:bg-[#10182B] p-0.5"
                role="radiogroup"
                aria-label="Response typography style"
              >
                {TYPOGRAPHY_MODES.map((tm) => {
                  const active = typographyMode === tm.id;
                  return (
                    <button
                      key={tm.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onTypographyModeChange(tm.id)}
                      title={language === 'hi' ? tm.descHi : tm.desc}
                      className={`rounded-lg px-3 py-1 text-xs font-medium transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[#004AC6] text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80 hover:text-[#004AC6]'
                      }`}
                    >
                      {language === 'hi' ? tm.labelHi : tm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {messages.map((msg, idx) => {
              const isLast = idx === messages.length - 1;
              const isUser = msg.role === 'user';
              const isEditingThis = editingMsgId === msg.id;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end animate-rise">
                    <div className="max-w-[88%] sm:max-w-[78%] flex flex-col items-end gap-1.5">
                      {msg.attachmentName && (
                        <div className="flex items-center gap-2 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-white dark:bg-[#10182B] px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 shadow-sm">
                          {msg.attachmentPreviewUrl ? (
                            <img
                              src={msg.attachmentPreviewUrl}
                              alt={msg.attachmentName}
                              className="h-8 w-8 rounded object-cover"
                            />
                          ) : (
                            <FileText className="h-4 w-4 text-[#004AC6] dark:text-[#60A5FA]" />
                          )}
                          <span className="truncate max-w-[200px]">{msg.attachmentName}</span>
                        </div>
                      )}

                      {isEditingThis ? (
                        <div className="w-full min-w-[260px] rounded-2xl border border-[#004AC6]/50 bg-white dark:bg-[#10182B] p-3 shadow-sm">
                          <textarea
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            rows={3}
                            aria-label="Edit message"
                            className="w-full resize-none bg-transparent text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                          />
                          <div className="mt-2 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800"
                            >
                              {t.cancel}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editDraft.trim()) {
                                  onEditMessage(msg.id, editDraft.trim());
                                }
                                setEditingMsgId(null);
                              }}
                              className="rounded-lg bg-[#004AC6] hover:bg-[#003CA3] text-white px-3 py-1.5 text-xs font-medium"
                            >
                              {t.save}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl rounded-tr-sm bg-[#004AC6] text-white px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words shadow-sm shadow-[#004AC6]/18">
                          {msg.content}
                        </div>
                      )}

                      {!isEditingThis && !isGenerating && (
                        <div className="flex items-center gap-1 pr-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(msg)}
                            aria-label="Copy user message"
                            className="p-1 rounded text-slate-400 hover:text-[#004AC6] dark:hover:text-slate-200 transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditDraft(msg.content);
                            }}
                            aria-label="Edit message"
                            className="p-1 rounded text-slate-400 hover:text-[#004AC6] dark:hover:text-slate-200 transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              // Assistant message card
              return (
                <div key={msg.id} className="flex items-start gap-3 animate-rise">
                  <div className="shrink-0 mt-1">
                    <BrandLogo size={32} className="ring-1 ring-black/10 dark:ring-white/10" />
                  </div>
                  <div className="flex-1 min-w-0 rounded-2xl border border-[#E4E7F5] dark:border-slate-800/80 bg-white dark:bg-[#10182B] cloud-card px-4 sm:px-5 py-4">
                    <div className="mb-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-display text-[13px] text-slate-900 dark:text-slate-100">
                        {t.brandTitle}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {language === 'hi'
                          ? getSolverMode(msg.mode).shortHi
                          : getSolverMode(msg.mode).shortEn}
                      </span>
                    </div>

                    {msg.isError ? (
                      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300 flex items-start gap-2.5">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <p>{msg.content}</p>
                          {isLast && (
                            <button
                              type="button"
                              onClick={onRegenerate}
                              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 px-3 py-1.5 text-xs font-medium transition-colors"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Retry</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : msg.isStreaming && !msg.content ? (
                      <div
                        className="flex items-center gap-3 py-2 text-sm text-slate-600 dark:text-slate-300"
                        role="status"
                        aria-live="polite"
                        aria-label={activeThinkingText}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="typing-dot h-2 w-2 rounded-full bg-[#004AC6] dark:bg-[#60A5FA]" />
                          <span className="typing-dot h-2 w-2 rounded-full bg-[#2563EB] dark:bg-[#93C5FD]" />
                          <span className="typing-dot h-2 w-2 rounded-full bg-[#6366F1] dark:bg-[#A5B4FC]" />
                        </div>
                        <span className="text-xs sm:text-[13px] font-medium text-slate-600 dark:text-slate-300">
                          {activeThinkingText}
                        </span>
                      </div>
                    ) : (
                      <div className="text-slate-800 dark:text-slate-100">
                        {msg.toolkitBundle ? (
                          <InlineToolkitCards
                            bundle={msg.toolkitBundle}
                            onUpdateBundle={(next) => onUpdateToolkitBundle?.(msg.id, next)}
                          />
                        ) : (
                          <MarkdownRenderer
                            content={msg.content}
                            typographyMode={typographyMode}
                            isStreaming={Boolean(msg.isStreaming)}
                          />
                        )}
                        {msg.developerPhoto?.url && (
                          <figure className="mt-3 max-w-xs overflow-hidden rounded-2xl border border-[#DCE2F3] dark:border-slate-700/80 bg-[#F7F9FF] dark:bg-[#0B1221]">
                            <img
                              src={msg.developerPhoto.url}
                              alt={msg.developerPhoto.caption}
                              className="w-full h-auto max-h-80 object-cover"
                            />
                            <figcaption className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                              {msg.developerPhoto.caption}
                            </figcaption>
                          </figure>
                        )}
                      </div>
                    )}

                    {!msg.isStreaming && !msg.isError && msg.content && (
                      <div className="mt-3 pt-2.5 border-t border-[#F0F2FA] dark:border-slate-800/70 flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80 hover:text-[#004AC6] dark:hover:text-white transition-colors"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              <span>{t.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>{t.copy}</span>
                            </>
                          )}
                        </button>

                        {voiceEnabled && (
                          <div className="inline-flex items-center gap-1">
                            {speakingMessageId === msg.id && voicePlaybackStatus === 'loading' ? (
                              <button
                                type="button"
                                onClick={onStopVoice}
                                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-[#004AC6] dark:text-[#60A5FA] bg-[#EFF4FF] dark:bg-blue-500/15"
                              >
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Loading voice…</span>
                              </button>
                            ) : speakingMessageId === msg.id && voicePlaybackStatus === 'playing' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={onPauseVoice}
                                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[#004AC6] dark:text-[#60A5FA] bg-[#EFF4FF] dark:bg-blue-500/15"
                                >
                                  <Pause className="h-3.5 w-3.5" />
                                  <span>Pause</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={onStopVoice}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15"
                                >
                                  <Square className="h-3.5 w-3.5" />
                                  <span>Stop</span>
                                </button>
                              </>
                            ) : speakingMessageId === msg.id && voicePlaybackStatus === 'paused' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void onResumeVoice()}
                                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[#004AC6] dark:text-[#60A5FA] bg-[#EFF4FF] dark:bg-blue-500/15"
                                >
                                  <Play className="h-3.5 w-3.5" />
                                  <span>Resume</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={onStopVoice}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15"
                                >
                                  <Square className="h-3.5 w-3.5" />
                                  <span>Stop</span>
                                </button>
                              </>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onToggleSpeak(msg)}
                                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80 hover:text-[#004AC6] dark:hover:text-white transition-colors"
                                >
                                  <Volume2 className="h-3.5 w-3.5" />
                                  <span>{t.readAloud}</span>
                                </button>
                                {speakingMessageId === msg.id && voiceCanReplay && onReplayVoice && (
                                  <button
                                    type="button"
                                    onClick={() => void onReplayVoice()}
                                    aria-label="Replay voice"
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80 hover:text-[#004AC6]"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Replay</span>
                                  </button>
                                )}
                              </div>
                            )}
                            {speakingMessageId === msg.id && voiceAudioSource === 'browser-fallback' && (
                              <span
                                className="ml-1 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                                title="Playing with device browser voice because Gemini TTS is temporarily unavailable"
                              >
                                Fallback voice
                              </span>
                            )}
                            {onVoiceRateChange && (
                              <button
                                type="button"
                                data-testid="inline-voice-speed-btn"
                                onClick={() => {
                                  const steps = [0.85, 1, 1.25, 1.5];
                                  const curIdx = steps.findIndex((s) => Math.abs(s - voiceRate) < 0.08);
                                  const nextRate = steps[(curIdx + 1) % steps.length];
                                  onVoiceRateChange(nextRate);
                                }}
                                aria-label={`Voice speed ${voiceRate}x. Click to change speed.`}
                                title={language === 'hi' ? 'आवाज़ की गति बदलें' : 'Change voice playback speed'}
                                className="ml-0.5 rounded-lg border border-[#E4E7F5] dark:border-slate-700/80 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400 hover:bg-[#EFF4FF] dark:hover:bg-slate-800 hover:text-[#004AC6] dark:hover:text-[#93C5FD] transition-colors"
                              >
                                {Number.isInteger(voiceRate) ? `${voiceRate}.0×` : `${Number(voiceRate.toFixed(2))}×`}
                              </button>
                            )}
                          </div>
                        )}

                        {isLast && (
                          <button
                            type="button"
                            onClick={onRegenerate}
                            disabled={isGenerating}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80 hover:text-[#004AC6] dark:hover:text-white transition-colors disabled:opacity-40"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>{t.regenerate}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} className="h-4" />
          </div>
        )}
      </main>

      {/* Pinned bottom composer for active conversations */}
      {!isEmpty && (
        <div className="shrink-0 border-t border-[#E4E7F5]/90 dark:border-slate-800/70 bg-white/85 dark:bg-[#080D1A]/90 backdrop-blur-md px-4 sm:px-6 pt-3 pb-3">
          <div className="mx-auto max-w-3xl">
            <ChatComposer
              value={inputValue}
              onChange={onInputChange}
              onSend={onSend}
              onStop={onStop}
              isGenerating={isGenerating}
              mode={mode}
              onModeChange={onModeChange}
              language={language}
              voiceEnabled={voiceEnabled}
              attachment={attachment}
              onAttach={onAttach}
              onOpenTool={onOpenTool}
              onOpenHandwrittenStudio={onOpenHandwrittenStudio}
              selectedToolkitTools={selectedToolkitTools}
              onToggleToolkitTool={onToggleToolkitTool}
              onRemoveToolkitTool={onRemoveToolkitTool}
              onClearToolkitTools={onClearToolkitTools}
              toolkitSelectionError={toolkitSelectionError}
              onDismissToolkitError={onDismissToolkitError}
              openToolkitPanelTick={openToolkitPanelTick}
              imageQuota={imageQuota}
              isSignedIn={isSignedIn}
              studentToolsRequireLogin={studentToolsRequireLogin}
            />
            <p className="mt-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
              {t.disclaimer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
