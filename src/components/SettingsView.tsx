import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  DeveloperProfileConfig,
  Language,
  SolverMode,
  ThemeMode,
  TypographyMode,
  UserPreferences,
  UserProfile,
  VoiceServiceStatus,
} from '../types';
import type { PlayVoiceOptions, VoiceAudioSource, VoicePlaybackStatus } from '../hooks/useVoicePlayer';
import type { AccessPolicy } from '../utils/accessPolicy';
import { getAuthHeaders } from '../utils/apiAuth';
import { SOLVER_MODES } from '../utils/chatHelpers';
import { getUiStrings, TYPOGRAPHY_MODES } from '../utils/i18n';
import {
  DEFAULT_VOICE_NAME,
  GEMINI_VOICES,
  MULTILINGUAL_TEST_SAMPLES,
  type GeminiVoiceName,
} from '../utils/voiceConfig';
import { SVG_STUDIO_ENABLED } from '../config/features';
import {
  LOCKED_APP_ATTRIBUTION,
  OWNER_CONFIRM_HEADER,
  OWNER_CONFIRM_VALUE,
  type SecurityEventRecord,
} from '../utils/securityPolicy';
import { BrandLogo } from './BrandLogo';

interface SettingsViewProps {
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  user: UserProfile | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onClearHistory: () => Promise<void>;
  conversationCount: number;
  onOpenMobileSidebar: () => void;
  isAdmin: boolean;
  accessPolicy: AccessPolicy;
  onSaveAccessPolicy: (patch: Partial<AccessPolicy>) => Promise<{ ok: boolean; error?: string }>;
  voiceStatus: VoiceServiceStatus;
  voiceStatusLoading: boolean;
  onRefreshVoiceStatus: () => Promise<void>;
  voicePlaybackStatus: VoicePlaybackStatus;
  voiceActiveId: string | null;
  voiceError: string | null;
  voiceProgress: number;
  voiceAudioSource: VoiceAudioSource;
  voiceDetectedLanguage: string | null;
  voiceFallbackNotice: string | null;
  voiceCanReplay: boolean;
  onPlayVoiceText: (
    text: string,
    id: string,
    optionsOrSpeed?: number | PlayVoiceOptions
  ) => Promise<{ ok: boolean; error?: string }>;
  onPauseVoice: () => void;
  onResumeVoice: () => Promise<void>;
  onStopVoice: () => void;
  onReplayVoice: () => Promise<void>;
}

export function SettingsView({
  preferences,
  onUpdatePreferences,
  user,
  onSignIn,
  onSignOut,
  onClearHistory,
  conversationCount,
  onOpenMobileSidebar,
  isAdmin,
  accessPolicy,
  onSaveAccessPolicy,
  voiceStatus,
  voiceStatusLoading,
  onRefreshVoiceStatus,
  voicePlaybackStatus,
  voiceActiveId,
  voiceError,
  voiceProgress,
  voiceAudioSource,
  voiceDetectedLanguage,
  voiceFallbackNotice,
  voiceCanReplay,
  onPlayVoiceText,
  onPauseVoice,
  onResumeVoice,
  onStopVoice,
  onReplayVoice,
}: SettingsViewProps) {
  const t = getUiStrings(preferences.language);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  const [policyDraft, setPolicyDraft] = useState<AccessPolicy>(accessPolicy);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyMsg, setPolicyMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [devProfile, setDevProfile] = useState<DeveloperProfileConfig>({
    instagramHandle: '',
    instagramUrl: '',
    hasApprovedPhoto: false,
    photoUrl: '',
    version: '',
    lastUpdated: '',
    changelog: '',
  });
  const [savingDevProfile, setSavingDevProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [devProfileMsg, setDevProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [ownerConfirmed, setOwnerConfirmed] = useState(false);
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  const [ttsText, setTtsText] = useState(
    preferences.language === 'hi'
      ? 'नमस्ते! आपका स्वागत है।'
      : 'Hello, welcome to Your AI Nova.'
  );
  const selectedVoiceName: GeminiVoiceName = preferences.voiceName ?? DEFAULT_VOICE_NAME;

  useEffect(() => {
    setPolicyDraft(accessPolicy);
  }, [accessPolicy]);

  const loadSecurityEvents = async () => {
    setLoadingEvents(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/security-events', { headers, cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as { events?: SecurityEventRecord[] };
      if (Array.isArray(json.events)) setSecurityEvents(json.events);
    } catch {
      // ignore transient errors
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    const loadProfile = async () => {
      try {
        const res = await fetch('/api/identity', { cache: 'no-store' });
        if (!res.ok) return;
        const json = (await res.json()) as { developerProfile?: DeveloperProfileConfig };
        if (!cancelled && json.developerProfile) {
          setDevProfile(json.developerProfile);
        }
      } catch {
        // ignore transient errors
      }
    };
    void loadProfile();
    void loadSecurityEvents();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const handleSaveDevProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerConfirmed) {
      setDevProfileMsg({
        type: 'err',
        text: 'Please check the owner confirmation box before updating the official developer profile.',
      });
      return;
    }
    setSavingDevProfile(true);
    setDevProfileMsg(null);
    try {
      const headers = await getAuthHeaders({
        'Content-Type': 'application/json',
        [OWNER_CONFIRM_HEADER]: OWNER_CONFIRM_VALUE,
      });
      const res = await fetch('/api/admin/developer-profile', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          instagramHandle: devProfile.instagramHandle,
          version: devProfile.version,
          lastUpdated: devProfile.lastUpdated,
          changelog: devProfile.changelog,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        developerProfile?: DeveloperProfileConfig;
        error?: string;
      };
      if (!res.ok || !json.developerProfile) {
        setDevProfileMsg({ type: 'err', text: json.error || 'Could not save developer profile.' });
        return;
      }
      setDevProfile(json.developerProfile);
      setOwnerConfirmed(false);
      setDevProfileMsg({ type: 'ok', text: 'Developer profile updated for Your AI Nova.' });
      void loadSecurityEvents();
    } catch {
      setDevProfileMsg({ type: 'err', text: 'Network error while saving developer profile.' });
    } finally {
      setSavingDevProfile(false);
    }
  };

  const handleDevPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!ownerConfirmed) {
      setDevProfileMsg({
        type: 'err',
        text: 'Check the owner confirmation box first to authorize replacing the developer photo.',
      });
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setDevProfileMsg({ type: 'err', text: 'Upload a PNG, JPEG, or WebP image.' });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setDevProfileMsg({ type: 'err', text: 'Developer photo must be smaller than 4 MB.' });
      return;
    }
    setUploadingPhoto(true);
    setDevProfileMsg(null);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const headers = await getAuthHeaders({
        'Content-Type': 'application/json',
        [OWNER_CONFIRM_HEADER]: OWNER_CONFIRM_VALUE,
      });
      const res = await fetch('/api/admin/developer-photo', {
        method: 'POST',
        headers,
        body: JSON.stringify({ dataBase64 }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        developerProfile?: DeveloperProfileConfig;
        error?: string;
      };
      if (!res.ok || !json.developerProfile) {
        setDevProfileMsg({ type: 'err', text: json.error || 'Could not upload developer photo.' });
        return;
      }
      setDevProfile(json.developerProfile);
      setOwnerConfirmed(false);
      setDevProfileMsg({ type: 'ok', text: 'Approved developer photo uploaded.' });
      void loadSecurityEvents();
    } catch {
      setDevProfileMsg({ type: 'err', text: 'Failed to upload developer photo.' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveDevPhoto = async () => {
    if (!ownerConfirmed) {
      setDevProfileMsg({
        type: 'err',
        text: 'Check the owner confirmation box first to authorize removing the developer photo.',
      });
      return;
    }
    setUploadingPhoto(true);
    setDevProfileMsg(null);
    try {
      const headers = await getAuthHeaders({
        'X-Requested-With': 'XMLHttpRequest',
        [OWNER_CONFIRM_HEADER]: OWNER_CONFIRM_VALUE,
      });
      const res = await fetch('/api/admin/developer-photo', { method: 'DELETE', headers });
      const json = (await res.json().catch(() => ({}))) as {
        developerProfile?: DeveloperProfileConfig;
        error?: string;
      };
      if (!res.ok || !json.developerProfile) {
        setDevProfileMsg({ type: 'err', text: json.error || 'Could not remove developer photo.' });
        return;
      }
      setDevProfile(json.developerProfile);
      setOwnerConfirmed(false);
      setDevProfileMsg({ type: 'ok', text: 'Approved developer photo removed.' });
      void loadSecurityEvents();
    } catch {
      setDevProfileMsg({ type: 'err', text: 'Network error while removing photo.' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const previewSampleText =
    preferences.language === 'hi'
      ? 'नमस्ते! आपका स्वागत है। मैं Your AI Nova हूँ।'
      : 'Hello, welcome to Your AI Nova.';

  const previewSpecificVoice = (voiceName: GeminiVoiceName) => {
    const sample =
      preferences.language === 'hi'
        ? `नमस्ते! यह ${voiceName} आवाज़ है, Your AI Nova पर।`
        : `Hello! I'm ${voiceName}, ready to speak naturally on Your AI Nova.`;
    void onPlayVoiceText(sample, `settings-preview-${voiceName}`, {
      voiceName,
      speed: preferences.voiceRate,
      languageHint: preferences.language,
    });
  };

  const testVoice = () => {
    void onPlayVoiceText(previewSampleText, 'settings-preview', {
      voiceName: selectedVoiceName,
      speed: preferences.voiceRate,
      languageHint: preferences.language,
    });
  };

  const handlePlayCustomTts = () => {
    void onPlayVoiceText(ttsText, 'settings-custom-tts', {
      voiceName: selectedVoiceName,
      speed: preferences.voiceRate,
      languageHint: preferences.language,
    });
  };

  const handleConfirmClear = async () => {
    setClearing(true);
    setClearError(null);
    try {
      await onClearHistory();
      setConfirmClear(false);
    } catch {
      setClearError('Could not clear conversation history right now. Please try again.');
    } finally {
      setClearing(false);
    }
  };

  const handleSaveAdminPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    setPolicyMsg(null);
    try {
      const result = await onSaveAccessPolicy({
        studentToolsRequireLogin: policyDraft.studentToolsRequireLogin,
        handwrittenNotesReminderEnabled: policyDraft.handwrittenNotesReminderEnabled,
        handwrittenNotesReminderText: policyDraft.handwrittenNotesReminderText,
        handwrittenNotesReminderTextHi: policyDraft.handwrittenNotesReminderTextHi,
        enforceImageDailyLimit: policyDraft.enforceImageDailyLimit,
        imageDailyLimit: Number(policyDraft.imageDailyLimit),
        resetTimeZone: policyDraft.resetTimeZone.trim(),
        freeFeaturesOpen: policyDraft.freeFeaturesOpen,
      });
      if (result.ok) {
        setPolicyMsg({ type: 'ok', text: 'Access rules and daily limits saved on the server.' });
      } else {
        setPolicyMsg({ type: 'err', text: result.error || 'Could not save settings.' });
      }
    } catch {
      setPolicyMsg({ type: 'err', text: 'Network error while saving admin settings.' });
    } finally {
      setSavingPolicy(false);
    }
  };

  return (
    <div className="flex flex-col h-screen min-w-0 flex-1 cloud-canvas-bg">
      <header className="flex items-center gap-3 h-16 px-4 sm:px-6 border-b border-[#E4E7F5] dark:border-slate-800/70 bg-white/80 dark:bg-[#080D1A]/85 backdrop-blur-md shrink-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-[#EFF4FF] dark:hover:bg-slate-800/80"
        >
          <Menu className="h-5 w-5" />
        </button>
        <BrandLogo size={28} className="lg:hidden" />
        <h1 className="font-display text-base sm:text-[17px] text-slate-900 dark:text-slate-100">
          {t.settingsTitle}
        </h1>
      </header>

      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
        <div className="mx-auto max-w-2xl space-y-6">
          {/* Appearance, Typography & Language */}
          <section className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800/90 bg-white dark:bg-[#10182B] cloud-card divide-y divide-[#EEF0FA] dark:divide-slate-800/80">
            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                  Theme
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Soft daylight cloud theme by default, or calm dark mode.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-[#F2F5FC] dark:bg-[#162138] p-1 shrink-0">
                {(['light', 'dark'] as ThemeMode[]).map((mode) => {
                  const active = preferences.theme === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdatePreferences({ theme: mode })}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[#004AC6] text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {mode === 'dark' ? (
                        <Moon className="h-3.5 w-3.5" />
                      ) : (
                        <Sun className="h-3.5 w-3.5" />
                      )}
                      <span>{mode === 'dark' ? 'Dark' : 'Light'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                  Response Typography Mode
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Shapes both how answers are written and how headings and keywords appear.
                </p>
              </div>
              <div
                className="inline-flex items-center gap-1 rounded-xl bg-[#F2F5FC] dark:bg-[#162138] p-1 shrink-0 self-start sm:self-auto"
                role="radiogroup"
                aria-label="Response typography mode"
              >
                {TYPOGRAPHY_MODES.map((tm) => {
                  const active = preferences.typographyMode === tm.id;
                  return (
                    <button
                      key={tm.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        onUpdatePreferences({ typographyMode: tm.id as TypographyMode })
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[#004AC6] text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {preferences.language === 'hi' ? tm.labelHi : tm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                  Language
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Applies to interface copy, voice recognition, and AI replies.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-[#F2F5FC] dark:bg-[#162138] p-1 shrink-0">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'hi', label: 'हिंदी' },
                  ] as { id: Language; label: string }[]
                ).map((lang) => {
                  const active = preferences.language === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => onUpdatePreferences({ language: lang.id })}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[#004AC6] text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Chat & Voice preferences */}
          <section className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800/90 bg-white dark:bg-[#10182B] cloud-card divide-y divide-[#EEF0FA] dark:divide-slate-800/80">
            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                  Default Solver Mode
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Starting specialization when you open a new chat.
                </p>
              </div>
              <select
                value={preferences.defaultMode}
                onChange={(e) =>
                  onUpdatePreferences({ defaultMode: e.target.value as SolverMode })
                }
                aria-label="Default solver mode"
                className="rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#162138] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-[#004AC6] focus:outline-none"
              >
                {SOLVER_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {preferences.language === 'hi' ? m.titleHi : m.titleEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                  Show Suggested Prompt Cards
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Display starter prompt suggestions on empty chats.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.showSuggestedPrompts}
                aria-label="Toggle suggested prompt cards"
                onClick={() =>
                  onUpdatePreferences({
                    showSuggestedPrompts: !preferences.showSuggestedPrompts,
                  })
                }
                className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${
                  preferences.showSuggestedPrompts
                    ? 'bg-[#004AC6]'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform translate-x-0.5 ${
                    preferences.showSuggestedPrompts ? 'translate-x-[22px]' : ''
                  }`}
                />
              </button>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                  Voice Input & Read Aloud
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Enable microphone dictation and read-aloud voice playback.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.voiceEnabled}
                aria-label="Toggle voice input and read aloud"
                onClick={() =>
                  onUpdatePreferences({ voiceEnabled: !preferences.voiceEnabled })
                }
                className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${
                  preferences.voiceEnabled
                    ? 'bg-[#004AC6]'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform translate-x-0.5 ${
                    preferences.voiceEnabled ? 'translate-x-[22px]' : ''
                  }`}
                />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                    Voice Playback Speed
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    Current speed: {preferences.voiceRate.toFixed(2)}×
                  </p>
                </div>
                <button
                  type="button"
                  onClick={testVoice}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF] dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Test voice</span>
                </button>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.5}
                step={0.05}
                value={preferences.voiceRate}
                onChange={(e) =>
                  onUpdatePreferences({ voiceRate: parseFloat(e.target.value) })
                }
                aria-label="Voice playback speed"
                className="w-full accent-[#004AC6]"
              />
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                  Auto-Speak Responses
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Automatically read finished assistant answers aloud.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.autoSpeak}
                aria-label="Toggle auto-speak responses"
                onClick={() =>
                  onUpdatePreferences({ autoSpeak: !preferences.autoSpeak })
                }
                className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${
                  preferences.autoSpeak
                    ? 'bg-[#004AC6]'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform translate-x-0.5 ${
                    preferences.autoSpeak ? 'translate-x-[22px]' : ''
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Gemini Multilingual Voice Studio */}
          <section
            data-testid="gemini-voice-panel"
            className="rounded-2xl border border-[#C7DBFF] dark:border-blue-500/35 bg-white dark:bg-[#10182B] cloud-card p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#EBF2FF] dark:bg-blue-500/20 text-[#004AC6] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                  <Volume2 className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                    Your AI Nova Multilingual Voice
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Primary voice:{' '}
                    <code className="font-mono text-[11px] bg-[#EEF2FF] dark:bg-slate-800 px-1.5 py-0.5 rounded text-[#003CA3] dark:text-[#93C5FD]">
                      {selectedVoiceName}
                    </code>{' '}
                    · Model: {voiceStatus.modelId} (Auto Hindi, English, Urdu &amp; Hinglish)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  data-testid="voice-verification-badge"
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                    voiceStatus.configured
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/30'
                  }`}
                >
                  {voiceStatus.configured ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <AlertCircle className="h-3 w-3" />
                  )}
                  <span>
                    {voiceStatus.configured ? 'Gemini TTS Ready' : 'Browser Fallback'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void onRefreshVoiceStatus()}
                  disabled={voiceStatusLoading}
                  aria-label="Refresh Gemini TTS status"
                  className="p-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 text-slate-500 hover:text-[#004AC6] hover:bg-[#EFF4FF] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${voiceStatusLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Selectable Gemini Prebuilt Voices with Preview */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Choose a prebuilt voice (click Preview to hear before selecting)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {GEMINI_VOICES.map((voice) => {
                  const isSelected = selectedVoiceName === voice.name;
                  const isPreviewLoading =
                    voicePlaybackStatus === 'loading' &&
                    voiceActiveId === `settings-preview-${voice.name}`;
                  const isPreviewPlaying =
                    voicePlaybackStatus === 'playing' &&
                    voiceActiveId === `settings-preview-${voice.name}`;

                  return (
                    <div
                      key={voice.name}
                      className={`rounded-xl border p-3 transition-all flex flex-col gap-2 ${
                        isSelected
                          ? 'border-[#004AC6] bg-[#EFF5FF]/80 dark:bg-blue-500/15 dark:border-blue-400'
                          : 'border-[#E4E7F5] dark:border-slate-700/80 bg-[#FAFBFD] dark:bg-[#0B1221]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdatePreferences({ voiceName: voice.name })}
                        aria-pressed={isSelected}
                        data-testid={`voice-option-${voice.name}`}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {voice.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#004AC6] dark:text-[#93C5FD]">
                            {isSelected && <Check className="h-3 w-3" />}
                            <span>{voice.styleTag}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                          {preferences.language === 'hi' ? voice.descriptionHi : voice.description}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          isPreviewPlaying
                            ? onStopVoice()
                            : previewSpecificVoice(voice.name)
                        }
                        disabled={voicePlaybackStatus === 'loading' && !isPreviewLoading}
                        className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] hover:bg-[#EFF4FF] dark:hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50"
                      >
                        {isPreviewLoading ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : isPreviewPlaying ? (
                          <Square className="h-3 w-3 text-red-600" />
                        ) : (
                          <Play className="h-3 w-3" />
                        )}
                        <span>{isPreviewPlaying ? 'Stop' : `Preview ${voice.label}`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Multilingual Quick Test Samples */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Quick multilingual test samples (auto-detects language without translating):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MULTILINGUAL_TEST_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setTtsText(sample.text);
                      void onPlayVoiceText(sample.text, `settings-sample-${sample.id}`, {
                        voiceName: selectedVoiceName,
                        speed: preferences.voiceRate,
                        languageHint: preferences.language,
                      });
                    }}
                    className="rounded-lg border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] hover:border-[#004AC6]/50 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                  >
                    {sample.label}: <span className="font-normal text-slate-500 dark:text-slate-400">{sample.text}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Text-to-Speech input */}
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Enter text to speak (English, Hindi, Urdu, Hinglish &amp; more)
              </span>
              <textarea
                rows={3}
                maxLength={3500}
                value={ttsText}
                onChange={(e) => setTtsText(e.target.value)}
                placeholder="Type or paste text in English, Hindi, Urdu, or Hinglish..."
                className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-3.5 py-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#004AC6] focus:outline-none resize-y"
              />
            </label>

            {/* Full Playback Controls: Play, Pause, Resume, Stop, Replay */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePlayCustomTts}
                disabled={voicePlaybackStatus === 'loading'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2 text-xs font-semibold shadow-sm disabled:opacity-50"
              >
                {voicePlaybackStatus === 'loading' && voiceActiveId === 'settings-custom-tts' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>Play ({selectedVoiceName})</span>
              </button>

              {voicePlaybackStatus === 'playing' && (
                <button
                  type="button"
                  onClick={onPauseVoice}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7DBFF] bg-[#EFF5FF] dark:bg-blue-500/15 px-3.5 py-2 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD]"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </button>
              )}

              {voicePlaybackStatus === 'paused' && (
                <button
                  type="button"
                  onClick={() => void onResumeVoice()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7DBFF] bg-[#EFF5FF] dark:bg-blue-500/15 px-3.5 py-2 text-xs font-semibold text-[#004AC6] dark:text-[#93C5FD]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Resume</span>
                </button>
              )}

              {(voicePlaybackStatus === 'playing' || voicePlaybackStatus === 'paused' || voicePlaybackStatus === 'loading') && (
                <button
                  type="button"
                  onClick={onStopVoice}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 dark:border-red-500/40 dark:bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop</span>
                </button>
              )}

              {voiceCanReplay && (
                <button
                  type="button"
                  onClick={() => void onReplayVoice()}
                  disabled={voicePlaybackStatus === 'loading'}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0D1526] hover:bg-[#EFF4FF] dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Replay</span>
                </button>
              )}

              {voiceDetectedLanguage && (
                <span className="ml-auto text-[11px] text-slate-500 dark:text-slate-400">
                  Detected: <strong className="text-slate-700 dark:text-slate-200">{voiceDetectedLanguage}</strong>
                  {voiceAudioSource === 'browser-fallback' && ' (Browser fallback)'}
                </span>
              )}
            </div>

            {(voicePlaybackStatus === 'playing' || voicePlaybackStatus === 'paused') && (
              <div className="h-1.5 w-full rounded-full bg-[#E4E7F5] dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#004AC6] transition-all duration-150"
                  style={{ width: `${voiceProgress}%` }}
                />
              </div>
            )}

            {voiceFallbackNotice && (
              <div
                role="status"
                data-testid="voice-fallback-notice"
                className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{voiceFallbackNotice}</span>
              </div>
            )}

            {voiceError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 dark:border-red-500/40 dark:bg-red-500/15 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{voiceError}</span>
              </div>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {voiceStatus.pricingNote} All Gemini voice requests run securely on the server—no API keys are sent to your browser. Playback speed ({preferences.voiceRate.toFixed(2)}×) applies automatically.
            </p>
          </section>

          {/* Account & Sync */}
          <section className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800/90 bg-white dark:bg-[#10182B] cloud-card p-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                Account & Sync
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {user
                  ? `Signed in as ${user.displayName || user.email} (${user.email})`
                  : SVG_STUDIO_ENABLED
                  ? 'Sign in with Google to save conversations, preferences, and SVG projects.'
                  : 'Sign in with Google to save your conversations and preferences across sessions.'}
              </p>
            </div>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF] dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.signOut}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 shadow-sm shadow-[#004AC6]/20"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{t.signInGoogle}</span>
              </button>
            )}
          </section>

          {/* Privacy & About */}
          <section className="rounded-2xl border border-[#E4E7F5] dark:border-slate-800/90 bg-white dark:bg-[#10182B] cloud-card p-5 space-y-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
              Privacy & Usage Notes
            </h2>
            <p>
              All AI requests run securely through the server endpoint using Google’s Gemini AI technology with{' '}
              <code className="font-mono text-[11px] bg-[#EEF2FF] dark:bg-slate-800 px-1.5 py-0.5 rounded text-[#003CA3] dark:text-[#93C5FD]">
                store: false
              </code>{' '}
              so prompts are not retained by the AI API.
            </p>
            <p>
              When signed in, your saved conversations and preferences stay private under your Google account. Your typography style preference is remembered automatically on this browser for your account.
            </p>
            <p className="pt-1 text-slate-500 dark:text-slate-400">
              {t.brandTitle} · {t.developedBy}
            </p>
          </section>

          {/* Admin-Only Access & Usage Limits Control */}
          {isAdmin && (
            <section
              data-testid="admin-access-panel"
              className="rounded-2xl border border-[#004AC6]/30 bg-white dark:bg-[#10182B] cloud-card p-5 space-y-5"
            >
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#004AC6] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                    Admin Settings: Feature Access &amp; Daily Limits
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Visible only to authorized administrators. Changes apply server-side immediately.
                  </p>
                </div>
              </div>

              <form onSubmit={(e) => void handleSaveAdminPolicy(e)} className="space-y-4">
                <div className="flex items-center justify-between gap-4 py-1">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Require login for Student Tools
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Blocks the 7 Student Tools for signed-out visitors (both UI and API).
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={policyDraft.studentToolsRequireLogin}
                    onClick={() =>
                      setPolicyDraft((p) => ({
                        ...p,
                        studentToolsRequireLogin: !p.studentToolsRequireLogin,
                      }))
                    }
                    className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${
                      policyDraft.studentToolsRequireLogin
                        ? 'bg-[#004AC6]'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block h-5 w-5 rounded-full bg-white shadow transition-transform translate-x-0.5 ${
                        policyDraft.studentToolsRequireLogin ? 'translate-x-[22px]' : ''
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 py-1">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Enforce daily image usage limit
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {SVG_STUDIO_ENABLED
                        ? 'Applies to Handwritten Notes Image and SVG Studio only. Other features remain free.'
                        : 'Applies to Handwritten Notes Image generation only. Other features remain free.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={policyDraft.enforceImageDailyLimit}
                    onClick={() =>
                      setPolicyDraft((p) => ({
                        ...p,
                        enforceImageDailyLimit: !p.enforceImageDailyLimit,
                      }))
                    }
                    className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${
                      policyDraft.enforceImageDailyLimit
                        ? 'bg-[#004AC6]'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block h-5 w-5 rounded-full bg-white shadow transition-transform translate-x-0.5 ${
                        policyDraft.enforceImageDailyLimit ? 'translate-x-[22px]' : ''
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Daily image limit (per user / day)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      disabled={!policyDraft.enforceImageDailyLimit}
                      value={policyDraft.imageDailyLimit}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({
                          ...p,
                          imageDailyLimit: Math.max(1, Math.min(500, Number(e.target.value) || 1)),
                        }))
                      }
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-50"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Daily reset timezone (IANA)
                    </span>
                    <input
                      type="text"
                      value={policyDraft.resetTimeZone}
                      onChange={(e) =>
                        setPolicyDraft((p) => ({ ...p, resetTimeZone: e.target.value }))
                      }
                      placeholder="Asia/Kolkata"
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-4 py-1">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Show Handwritten Notes reminder before generating
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Handwritten Notes remains available with a clear pre-generation usage notice.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={policyDraft.handwrittenNotesReminderEnabled}
                    onClick={() =>
                      setPolicyDraft((p) => ({
                        ...p,
                        handwrittenNotesReminderEnabled: !p.handwrittenNotesReminderEnabled,
                      }))
                    }
                    className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${
                      policyDraft.handwrittenNotesReminderEnabled
                        ? 'bg-[#004AC6]'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block h-5 w-5 rounded-full bg-white shadow transition-transform translate-x-0.5 ${
                        policyDraft.handwrittenNotesReminderEnabled ? 'translate-x-[22px]' : ''
                      }`}
                    />
                  </button>
                </div>

                <label className="block">
                  <span className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Reminder text (English)
                  </span>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={policyDraft.handwrittenNotesReminderText}
                    onChange={(e) =>
                      setPolicyDraft((p) => ({
                        ...p,
                        handwrittenNotesReminderText: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 resize-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Reminder text (Hindi)
                  </span>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={policyDraft.handwrittenNotesReminderTextHi}
                    onChange={(e) =>
                      setPolicyDraft((p) => ({
                        ...p,
                        handwrittenNotesReminderTextHi: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 resize-none"
                  />
                </label>

                {policyMsg && (
                  <div
                    role="status"
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                      policyMsg.type === 'ok'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200'
                        : 'border-red-300 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300'
                    }`}
                  >
                    {policyMsg.type === 'ok' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{policyMsg.text}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingPolicy}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-2 text-xs font-semibold shadow-sm disabled:opacity-50"
                  >
                    {savingPolicy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{savingPolicy ? 'Saving…' : 'Save Admin Settings'}</span>
                  </button>
                </div>
              </form>

              {/* Developer Identity Profile: Confirmed Instagram, Approved Photo & Verified Update Note */}
              <div className="border-t border-[#E4E7F5] dark:border-slate-800/80 pt-5 space-y-4">
                <div>
                  <h3 className="font-display text-[14px] text-slate-900 dark:text-white">
                    Your AI Nova: Verified Developer Profile
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Only confirmed details added here are shared. No username, version, or photo is ever invented.
                  </p>
                </div>

                <form onSubmit={(e) => void handleSaveDevProfile(e)} className="space-y-3">
                  <label className="block">
                    <span className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Confirmed Instagram Username (without @)
                    </span>
                    <input
                      type="text"
                      value={devProfile.instagramHandle}
                      onChange={(e) =>
                        setDevProfile((p) => ({ ...p, instagramHandle: e.target.value }))
                      }
                      placeholder="Leave blank until confirmed"
                      maxLength={31}
                      className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Verified Version (optional)
                      </span>
                      <input
                        type="text"
                        value={devProfile.version}
                        onChange={(e) =>
                          setDevProfile((p) => ({ ...p, version: e.target.value }))
                        }
                        placeholder="e.g., 1.0.0"
                        maxLength={40}
                        className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Verified Update Date (optional)
                      </span>
                      <input
                        type="text"
                        value={devProfile.lastUpdated}
                        onChange={(e) =>
                          setDevProfile((p) => ({ ...p, lastUpdated: e.target.value }))
                        }
                        placeholder="Leave blank if unrecorded"
                        maxLength={60}
                        className="w-full rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="rounded-xl border border-[#DCE2F3] dark:border-slate-700/80 bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {LOCKED_APP_ATTRIBUTION.attributionLine}
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      Locked
                    </span>
                  </div>

                  <label className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/20 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ownerConfirmed}
                      onChange={(e) => setOwnerConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-amber-400 text-[#004AC6] focus:ring-[#004AC6]"
                    />
                    <span>
                      I confirm as the verified owner that I want to save or update these official developer profile details or photo.
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {devProfile.hasApprovedPhoto && devProfile.photoUrl && (
                      <img
                        src={devProfile.photoUrl}
                        alt="Approved developer profile preview"
                        className="h-12 w-12 rounded-xl object-cover border border-[#DCE2F3] dark:border-slate-700"
                      />
                    )}
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-[#F7F9FF] dark:bg-[#131C30] hover:bg-[#EBF2FF] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingPhoto ? 'Uploading…' : 'Upload Approved Photo'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingPhoto}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          void handleDevPhotoUpload(file);
                        }}
                        className="hidden"
                      />
                    </label>
                    {devProfile.hasApprovedPhoto && (
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => void handleRemoveDevPhoto()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-500/40 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove Photo</span>
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={savingDevProfile}
                      className="ml-auto inline-flex items-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-4 py-1.5 text-xs font-semibold shadow-sm disabled:opacity-50"
                    >
                      {savingDevProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>{savingDevProfile ? 'Saving…' : 'Save Developer Profile'}</span>
                    </button>
                  </div>

                  {devProfileMsg && (
                    <div
                      role="status"
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                        devProfileMsg.type === 'ok'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200'
                          : 'border-red-300 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300'
                      }`}
                    >
                      {devProfileMsg.type === 'ok' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0" />
                      )}
                      <span>{devProfileMsg.text}</span>
                    </div>
                  )}
                </form>
              </div>

              {/* Owner-Only Security Activity Log */}
              <div className="border-t border-[#E4E7F5] dark:border-slate-800/80 pt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-[14px] text-slate-900 dark:text-white">
                      Security Activity (Owner Only)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Recent blocked attempts and owner updates kept in memory for this session.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadSecurityEvents()}
                    disabled={loadingEvents}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2F3] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-[#EFF4FF] dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingEvents ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
                {securityEvents.length === 0 ? (
                  <p className="rounded-xl bg-[#F7F9FF] dark:bg-[#0B1221] px-3 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                    No security events recorded since the server started.
                  </p>
                ) : (
                  <div className="max-h-48 overflow-y-auto divide-y divide-[#E4E7F5] dark:divide-slate-800 rounded-xl border border-[#DCE2F3] dark:border-slate-800 bg-[#FAF8FF] dark:bg-[#0B1221]">
                    {securityEvents.slice(0, 15).map((evt) => (
                      <div key={evt.id} className="px-3 py-2 text-[11px] space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {evt.type.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            {new Date(evt.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">{evt.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Danger Zone: Clear History */}
          <section className="rounded-2xl border border-red-500/25 bg-white dark:bg-[#10182B] cloud-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[15px] text-slate-900 dark:text-white">
                  {t.clearHistory}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {conversationCount} conversation{conversationCount === 1 ? '' : 's'} currently loaded.
                </p>
              </div>
              {confirmClear ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmClear()}
                    disabled={clearing}
                    className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    {clearing ? 'Clearing...' : 'Confirm delete'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setClearError(null);
                    setConfirmClear(true);
                  }}
                  disabled={conversationCount === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 text-red-600 dark:text-red-400 hover:bg-red-500/10 px-3.5 py-2 text-xs font-medium disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.clearHistory}</span>
                </button>
              )}
            </div>
            {clearError && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                {clearError}
              </p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
