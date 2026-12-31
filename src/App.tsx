import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  clearAllConversations,
  createConversation,
  DEFAULT_PREFERENCES,
  deleteConversation,
  deleteSvgProject,
  ensureUserProfile,
  listConversations,
  listMessages,
  listSvgProjects,
  renameConversation,
  saveMessage,
  saveSvgProject,
  updateConversationSummary,
  updateMessageContent,
  updateUserPreferences,
} from './lib/firestoreService';
import type {
  AppView,
  ChatAttachment,
  ChatMessage,
  ConversationRecord,
  ImageQuotaStatus,
  Language,
  SolverMode,
  StudentToolId,
  SvgProjectRecord,
  ThinkingPhase,
  ToolLaunchPayload,
  TypographyMode,
  UserPreferences,
  UserProfile,
} from './types';
import { DEFAULT_ACCESS_POLICY, isStudentToolLoginRequired } from './utils/accessPolicy';
import type { AccessPolicy } from './utils/accessPolicy';
import { getAuthHeaders } from './utils/apiAuth';
import { deriveFallbackTitle, generateSafeId } from './utils/chatHelpers';
import { formatMathForSpeech } from './utils/mathFormat';
import {
  detectLocalRedesignCommand,
  formatToolkitResultSummary,
  loadInlineToolkitBundles,
  normalizeStickyNotesList,
  parseToolkitPromptDirectives,
  saveInlineToolkitBundle,
  type InlineToolkitBundle,
} from './utils/chatToolkit';
import {
  MAX_TOOLS_ERROR_MESSAGE,
  MAX_TOOLS_ERROR_MESSAGE_HI,
  toggleToolkitSelection,
  type ToolkitCatalogId,
} from './utils/toolkitSelection';
import { loadTypographyMode, saveTypographyMode } from './utils/typographyPrefs';
import { SVG_STUDIO_ENABLED } from './config/features';
import { DEFAULT_VOICE_NAME, loadSavedVoiceName, saveVoiceNameLocal } from './utils/voiceConfig';
import {
  loadStudentContext,
  mediumToBaseLanguage,
  saveStudentContext,
  type StudentContext,
  type StudentLevel,
  type StudyMedium,
} from './utils/studyScope';
import { useVoicePlayer } from './hooks/useVoicePlayer';
import { ChatView } from './components/ChatView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPromptModal } from './components/LoginPromptModal';
import { Sidebar } from './components/Sidebar';

// Lazy-load secondary views & Student Toolkit modal to keep initial bundle lean
const ExploreView = lazy(() =>
  import('./components/ExploreView').then((m) => ({ default: m.ExploreView }))
);
const HelpView = lazy(() =>
  import('./components/HelpView').then((m) => ({ default: m.HelpView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const SvgStudioView = lazy(() =>
  import('./components/SvgStudioView').then((m) => ({ default: m.SvgStudioView }))
);
const HandwrittenStudioView = lazy(() =>
  import('./components/studio/HandwrittenStudioView').then((m) => ({
    default: m.HandwrittenStudioView,
  }))
);
const StudentToolkitModal = lazy(() =>
  import('./components/toolkit/StudentToolkitModal').then((m) => ({
    default: m.StudentToolkitModal,
  }))
);

function ViewLoadingFallback() {
  return (
    <div className="flex-1 flex items-center justify-center bg-[#FAF8FF] dark:bg-[#080D1A]">
      <div
        role="status"
        aria-label="Loading view"
        className="h-7 w-7 rounded-full border-2 border-[#004AC6]/25 border-t-[#004AC6] animate-spin"
      />
    </div>
  );
}

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authToast, setAuthToast] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    typographyMode: loadTypographyMode(null),
    voiceName: loadSavedVoiceName(null),
  }));
  const [activeView, setActiveView] = useState<AppView>('chat');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [svgProjects, setSvgProjects] = useState<SvgProjectRecord[]>([]);

  const [inputValue, setInputValue] = useState('');
  const [mode, setMode] = useState<SolverMode>('general');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [thinkingPhase, setThinkingPhase] = useState<ThinkingPhase | null>(null);

  const voicePlayer = useVoicePlayer(
    preferences.voiceRate,
    preferences.voiceName ?? DEFAULT_VOICE_NAME
  );

  // Student Productivity Toolkit (integrated directly inside the main chatbot)
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [selectedToolkitTools, setSelectedToolkitTools] = useState<ToolkitCatalogId[]>([]);
  const [toolkitSelectionError, setToolkitSelectionError] = useState<string | null>(null);
  const [openToolkitPanelTick, setOpenToolkitPanelTick] = useState(0);
  const [studentContext, setStudentContext] = useState<StudentContext>(() => loadStudentContext(null));
  const [activeTool, setActiveTool] = useState<StudentToolId>('intro');
  const [toolLaunchPayload, setToolLaunchPayload] = useState<ToolLaunchPayload | null>(null);
  const [imageQuota, setImageQuota] = useState<ImageQuotaStatus | null>(null);
  const [handwrittenQuota, setHandwrittenQuota] = useState<ImageQuotaStatus | null>(null);
  const [accessPolicy, setAccessPolicy] = useState<AccessPolicy>(DEFAULT_ACCESS_POLICY);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [loginPromptError, setLoginPromptError] = useState<string | null>(null);
  const [loginFeatureLabel, setLoginFeatureLabel] = useState<string | undefined>(undefined);
  const [handwrittenLaunch, setHandwrittenLaunch] = useState<{
    title: string;
    subject: string;
    mode: 'notes' | 'assignment' | 'qa' | 'project';
    text: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const pendingToolRef = useRef<ToolLaunchPayload | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshAccessConfig = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/config/access', { headers });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        policy?: AccessPolicy;
        isAdmin?: boolean;
      };
      if (data.policy) {
        setAccessPolicy(data.policy);
      }
      setIsAdmin(data.isAdmin === true);
    } catch {
      // keep existing policy state on transient offline errors
    }
  }, []);

  const refreshImageQuota = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const [imgRes, hwRes] = await Promise.all([
        fetch('/api/image-usage', { headers }),
        fetch('/api/student/usage', { headers }),
      ]);
      if (imgRes.ok) {
        const data = (await imgRes.json().catch(() => ({}))) as ImageQuotaStatus;
        if (typeof data.remaining === 'number') setImageQuota(data);
      }
      if (hwRes.ok) {
        const hwData = (await hwRes.json().catch(() => ({}))) as ImageQuotaStatus;
        if (typeof hwData.remaining === 'number') setHandwrittenQuota(hwData);
      }
    } catch {
      // keep previous quota state on transient offline errors
    }
  }, []);

  useEffect(() => {
    if (authReady) {
      void refreshAccessConfig();
      void refreshImageQuota();
      setStudentContext(loadStudentContext(user?.uid ?? null));
    }
  }, [authReady, user?.uid, refreshAccessConfig, refreshImageQuota]);

  const handleSaveStudentContext = useCallback(
    (next: StudentContext) => {
      setStudentContext(next);
      saveStudentContext(next, user?.uid ?? null);
      const baseLang = mediumToBaseLanguage(next.medium);
      if (baseLang !== preferences.language) {
        setPreferences((prev) => ({ ...prev, language: baseLang }));
        if (user) {
          void updateUserPreferences(user.uid, { language: baseLang }).catch(() => {});
        }
      }
    },
    [user, preferences.language]
  );

  const handleGlobalMediumChange = useCallback(
    (nextMedium: StudyMedium) => {
      const nextCtx = { ...studentContext, medium: nextMedium, updatedAt: Date.now() };
      handleSaveStudentContext(nextCtx);
    },
    [studentContext, handleSaveStudentContext]
  );

  const handleGlobalLevelChange = useCallback(
    (nextLevel: StudentLevel) => {
      const nextCtx = { ...studentContext, level: nextLevel, updatedAt: Date.now() };
      handleSaveStudentContext(nextCtx);
    },
    [studentContext, handleSaveStudentContext]
  );

  const handleSaveAccessPolicy = useCallback(
    async (patch: Partial<AccessPolicy>): Promise<{ ok: boolean; error?: string }> => {
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const res = await fetch('/api/admin/access-policy', {
          method: 'PUT',
          headers,
          body: JSON.stringify(patch),
        });
        const json = (await res.json().catch(() => ({}))) as {
          policy?: AccessPolicy;
          error?: string;
        };
        if (!res.ok || !json.policy) {
          return { ok: false, error: json.error || 'Could not update settings.' };
        }
        setAccessPolicy(json.policy);
        void refreshImageQuota();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while updating settings. Please try again.' };
      }
    },
    [refreshImageQuota]
  );

  const openLoginPromptForTool = useCallback((payload: ToolLaunchPayload) => {
    const toolNames: Partial<Record<StudentToolId, string>> = {
      'question-paper': 'Question Paper Maker',
      flashcards: 'Flashcard Maker',
      mindmap: 'Mind Map Creator',
      'sticky-notes': 'Sticky Notes',
      'short-notes': 'Short Notes Maker',
      'study-planner': 'Study Planner',
      quiz: 'Quiz Generator',
    };
    pendingToolRef.current = payload;
    setLoginFeatureLabel(toolNames[payload.tool]);
    setLoginPromptError(null);
    setLoginPromptOpen(true);
  }, []);

  const handleToggleToolkitTool = useCallback(
    (toolId: ToolkitCatalogId) => {
      setToolkitSelectionError(null);
      setSelectedToolkitTools((prev) => {
        const res = toggleToolkitSelection(prev, toolId);
        if (res.limitError) {
          setToolkitSelectionError(
            preferences.language === 'hi' ? MAX_TOOLS_ERROR_MESSAGE_HI : MAX_TOOLS_ERROR_MESSAGE
          );
          return prev;
        }
        return res.next;
      });
    },
    [preferences.language]
  );

  const handleRemoveToolkitTool = useCallback((toolId: ToolkitCatalogId) => {
    setToolkitSelectionError(null);
    setSelectedToolkitTools((prev) => prev.filter((id) => id !== toolId));
  }, []);

  const handleClearToolkitTools = useCallback(() => {
    setToolkitSelectionError(null);
    setSelectedToolkitTools([]);
  }, []);

  const handleUpdateToolkitBundle = useCallback(
    (messageId: string, nextBundle: InlineToolkitBundle) => {
      saveInlineToolkitBundle(messageId, nextBundle);
      setMessagesByConv((prev) => {
        const updated: Record<string, ChatMessage[]> = {};
        for (const [convId, list] of Object.entries(prev)) {
          updated[convId] = list.map((m) =>
            m.id === messageId
              ? { ...m, toolkitBundle: nextBundle, updatedAt: Date.now() }
              : m
          );
        }
        return updated;
      });
    },
    []
  );

  const handleOpenTool = useCallback(
    (payload: ToolLaunchPayload) => {
      // Keep Student Toolkit inside the main chatbot by selecting the tool chip inline
      const validInlineIds: ReadonlyArray<string> = [
        'short-notes',
        'assignment-builder',
        'handwritten',
        'sticky-notes',
        'mindmap',
        'flashcards',
        'quiz',
        'question-paper',
        'study-planner',
      ];
      setActiveView('chat');
      if (validInlineIds.includes(payload.tool)) {
        const tid = payload.tool as ToolkitCatalogId;
        setSelectedToolkitTools((prev) =>
          prev.includes(tid) ? prev : toggleToolkitSelection(prev, tid).next
        );
        if (payload.topic) setInputValue(payload.topic);
      }
      setOpenToolkitPanelTick((n) => n + 1);
      void refreshImageQuota();
    },
    [refreshImageQuota]
  );

  const handleOpenToolkitFromSidebar = useCallback(() => {
    setActiveView('chat');
    setOpenToolkitPanelTick((n) => n + 1);
    void refreshImageQuota();
  }, [refreshImageQuota]);

  const handleSendToolOutputToChat = useCallback((text: string) => {
    setActiveView('chat');
    setInputValue(text);
  }, []);

  // Sync dark/light class onto <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme]);

  // Listen to Firebase Auth state & load persisted Firestore data when signed in
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      try {
        if (fbUser) {
          const profile = await ensureUserProfile(fbUser);
          setUser(profile);
          setPreferences({
            theme: profile.theme,
            language: profile.language,
            voiceEnabled: profile.voiceEnabled,
            voiceRate: profile.voiceRate,
            voiceName: loadSavedVoiceName(fbUser.uid),
            autoSpeak: profile.autoSpeak,
            defaultMode: profile.defaultMode,
            showSuggestedPrompts: profile.showSuggestedPrompts,
            typographyMode: loadTypographyMode(fbUser.uid),
          });
          setMode(profile.defaultMode);

          const [convs, projects] = await Promise.all([
            listConversations(fbUser.uid),
            SVG_STUDIO_ENABLED ? listSvgProjects(fbUser.uid) : Promise.resolve([]),
          ]);
          setConversations(convs);
          setSvgProjects(projects);

          // Automatically open the Student Tool the user originally requested before signing in
          if (pendingToolRef.current) {
            const payload = pendingToolRef.current;
            pendingToolRef.current = null;
            setLoginPromptOpen(false);
            setLoginPromptError(null);
            setActiveTool(payload.tool);
            setToolLaunchPayload(payload);
            setToolkitOpen(true);
          }
        } else {
          setUser(null);
          setIsAdmin(false);
          setPreferences((prev) => ({
            ...prev,
            typographyMode: loadTypographyMode(null),
            voiceName: loadSavedVoiceName(null),
          }));
          setConversations([]);
          setMessagesByConv({});
          setSvgProjects([]);
          setActiveConversationId(null);
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
        setAuthToast('Could not sync account data right now. Please try signing in again.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Ensure disabled SVG Studio route/hash redirects safely to chat
  useEffect(() => {
    if (SVG_STUDIO_ENABLED) return;
    const guardStudioRoute = () => {
      if (typeof window !== 'undefined') {
        const path = window.location.pathname.toLowerCase();
        const hash = window.location.hash.toLowerCase();
        if (path === '/studio' || path === '/svg-studio' || hash === '#studio' || hash === '#svg-studio') {
          window.history.replaceState(null, '', '/');
          setActiveView('chat');
        }
      }
    };
    if (activeView === 'studio') {
      setActiveView('chat');
    }
    guardStudioRoute();
    window.addEventListener('hashchange', guardStudioRoute);
    return () => window.removeEventListener('hashchange', guardStudioRoute);
  }, [activeView]);

  // Stop speech & timers when unmounting
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setAuthToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setAuthToast((cur) => (cur === msg ? null : cur));
    }, 4500);
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthToast(null);
    setLoginPromptError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        const msg = 'Sign-in failed. Please allow popups and try again.';
        showToast(msg);
        setLoginPromptError(msg);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    abortRef.current?.abort();
    voicePlayer.stop();
    pendingToolRef.current = null;
    try {
      await signOutUser();
      setActiveView('chat');
    } catch (err) {
      console.error('Sign-out error:', err);
      showToast('Could not sign out right now. Please try again.');
    }
  };

  const handleUpdatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      if (patch.defaultMode) setMode(patch.defaultMode);
      if (patch.typographyMode) {
        saveTypographyMode(patch.typographyMode, user?.uid ?? null);
      }
      if (patch.voiceName) {
        saveVoiceNameLocal(user?.uid ?? null, patch.voiceName);
      }

      // Send only Firestore-whitelisted preference fields to avoid schema errors
      const { typographyMode: _ignoredTypo, voiceName: _ignoredVoice, ...firestorePatch } = patch;
      if (user && Object.keys(firestorePatch).length > 0) {
        void updateUserPreferences(user.uid, firestorePatch).catch((err) => {
          console.error('Failed to save preference:', err);
        });
      }
    },
    [user]
  );

  const handleTypographyModeChange = useCallback(
    (nextMode: TypographyMode) => {
      handleUpdatePreferences({ typographyMode: nextMode });
    },
    [handleUpdatePreferences]
  );

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    setIsGenerating(false);
    setThinkingPhase(null);
    setActiveConversationId(null);
    setInputValue('');
    setAttachment(null);
    setMode(preferences.defaultMode);
    setActiveView('chat');
  }, [preferences.defaultMode]);

  const handleSelectConversation = useCallback(
    async (convId: string) => {
      abortRef.current?.abort();
      setIsGenerating(false);
      setActiveConversationId(convId);
      setActiveView('chat');
      const conv = conversations.find((c) => c.id === convId);
      if (conv) setMode(conv.mode);

      if (user && !messagesByConv[convId]) {
        try {
          const loaded = await listMessages(user.uid, convId);
          const savedBundles = loadInlineToolkitBundles();
          const hydrated = loaded.map((m) =>
            savedBundles[m.id] ? { ...m, toolkitBundle: savedBundles[m.id] } : m
          );
          setMessagesByConv((prev) => ({ ...prev, [convId]: hydrated }));
        } catch (err) {
          console.error('Failed to load messages:', err);
          showToast('Could not load messages for this conversation.');
        }
      }
    },
    [conversations, messagesByConv, user, showToast]
  );

  const handleRenameConversation = async (id: string, newTitle: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle, updatedAt: Date.now() } : c))
    );
    if (user) {
      try {
        await renameConversation(user.uid, id, newTitle);
      } catch (err) {
        console.error('Rename failed:', err);
      }
    }
  };

  const handleDeleteConversation = async (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setMessagesByConv((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
    if (user) {
      try {
        await deleteConversation(user.uid, id);
      } catch (err) {
        console.error('Delete failed:', err);
      }
    }
  };

  const handleClearCurrentChat = () => {
    if (!activeConversationId) return;
    abortRef.current?.abort();
    setIsGenerating(false);
    setThinkingPhase(null);
    void handleDeleteConversation(activeConversationId);
  };

  const handleClearHistory = async () => {
    abortRef.current?.abort();
    setThinkingPhase(null);
    setConversations([]);
    setMessagesByConv({});
    setActiveConversationId(null);
    if (user) {
      await clearAllConversations(user.uid);
    }
  };

  const speakText = useCallback(
    (msg: ChatMessage) => {
      if (voicePlayer.activeId === msg.id && voicePlayer.playbackStatus === 'playing') {
        voicePlayer.pause();
        return;
      }
      if (voicePlayer.activeId === msg.id && voicePlayer.playbackStatus === 'paused') {
        void voicePlayer.resume();
        return;
      }
      const plain = formatMathForSpeech(msg.content);
      void voicePlayer
        .playText(plain, msg.id, {
          voiceName: preferences.voiceName ?? DEFAULT_VOICE_NAME,
          speed: preferences.voiceRate,
          languageHint: preferences.language,
        })
        .then((res) => {
          if (!res.ok && res.error) {
            showToast(res.error);
          }
        });
    },
    [voicePlayer, preferences.voiceRate, preferences.voiceName, preferences.language, showToast]
  );

  // Core streaming send helper
  const streamAssistantTurn = useCallback(
    async (
      convId: string,
      historyForApi: ChatMessage[],
      activeMode: SolverMode,
      activeLang: Language,
      convTitle: string
    ): Promise<boolean> => {
      const assistantMsgId = generateSafeId('msg');
      const now = Date.now();
      const placeholder: ChatMessage = {
        id: assistantMsgId,
        ownerId: user?.uid ?? 'guest',
        conversationId: convId,
        role: 'assistant',
        content: '',
        attachmentName: '',
        attachmentMimeType: '',
        mode: activeMode,
        createdAt: now,
        updatedAt: now,
        isStreaming: true,
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [convId]: [...(prev[convId] ?? []), placeholder],
      }));
      setIsGenerating(true);
      setThinkingPhase('understanding');

      const controller = new AbortController();
      abortRef.current = controller;

      let fullText = '';
      let hadError = false;

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            mode: activeMode,
            language: activeLang,
            medium: studentContext.medium,
            studentContext: {
              level: studentContext.level,
              subject: studentContext.subject,
              topic: studentContext.topic,
              referenceText: studentContext.referenceText,
              referenceFileName: studentContext.referenceFileName,
            },
            typographyMode: preferences.typographyMode,
            messages: historyForApi.map((m) => ({
              role: m.role,
              content: m.content,
              attachment:
                m.attachmentBase64 && m.attachmentMimeType
                  ? {
                      name: m.attachmentName,
                      mimeType: m.attachmentMimeType,
                      base64: m.attachmentBase64,
                    }
                  : undefined,
            })),
          }),
        });

        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || `Server error (${res.status}).`);
        }

        if (!res.body) {
          throw new Error('Streaming response body was empty.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const processBlock = (block: string) => {
          const dataLine = block
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!dataLine) return;
          const rawJson = dataLine.slice(5).trim();
          if (!rawJson) return;

          let evt: {
            type?: 'status' | 'delta' | 'media' | 'done' | 'error';
            phase?: ThinkingPhase;
            text?: string;
            message?: string;
            media?: { type?: string; url?: string; caption?: string };
          };
          try {
            evt = JSON.parse(rawJson) as typeof evt;
          } catch {
            return;
          }

          if (evt.type === 'status' && evt.phase) {
            setThinkingPhase(evt.phase);
          } else if (evt.type === 'delta' && evt.text) {
            setThinkingPhase('writing');
            fullText += evt.text;
            setMessagesByConv((prev) => ({
              ...prev,
              [convId]: (prev[convId] ?? []).map((m) =>
                m.id === assistantMsgId ? { ...m, content: fullText } : m
              ),
            }));
          } else if (
            evt.type === 'media' &&
            evt.media?.type === 'developer_photo' &&
            typeof evt.media.url === 'string' &&
            typeof evt.media.caption === 'string'
          ) {
            const photo = { url: evt.media.url, caption: evt.media.caption };
            setMessagesByConv((prev) => ({
              ...prev,
              [convId]: (prev[convId] ?? []).map((m) =>
                m.id === assistantMsgId ? { ...m, developerPhoto: photo } : m
              ),
            }));
          } else if (evt.type === 'error') {
            hadError = true;
            const errMsg = evt.message || 'Server Error: Unable to generate an answer. Please click Retry.';
            fullText = errMsg;
            setMessagesByConv((prev) => ({
              ...prev,
              [convId]: (prev[convId] ?? []).map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: errMsg, isStreaming: false, isError: true }
                  : m
              ),
            }));
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n\n');
          buffer = lines.pop() ?? '';

          for (const block of lines) {
            processBlock(block);
          }
        }

        // Flush any remaining SSE block without trailing blank line
        if (buffer.trim()) {
          processBlock(buffer);
        }

        // Never leave a blank assistant message silently
        if (!hadError && !fullText.trim()) {
          hadError = true;
          fullText = 'Server Error: No answer was received. Please click Retry.';
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          fullText = fullText || '(Generation stopped)';
        } else {
          hadError = true;
          const raw = err instanceof Error ? err.message : String(err);
          if (raw.toLowerCase().includes('failed to fetch') || raw.toLowerCase().includes('networkerror')) {
            fullText = 'Network Error: Could not reach the Your AI server. Check your connection and click Retry.';
          } else {
            fullText = raw || 'Unable to reach the Your AI server right now. Please click Retry.';
          }
        }
      } finally {
        setIsGenerating(false);
        setThinkingPhase(null);
        abortRef.current = null;
        setMessagesByConv((prev) => ({
          ...prev,
          [convId]: (prev[convId] ?? []).map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: fullText, isStreaming: false, isError: hadError }
              : m
          ),
        }));

        if (!hadError && fullText.trim() && preferences.autoSpeak && preferences.voiceEnabled) {
          speakText({ ...placeholder, content: fullText, isStreaming: false });
        }

        // Update local conversation metadata immediately
        const totalMessages = historyForApi.length + (hadError ? 0 : 1);
        const preview = fullText.replace(/\s+/g, ' ').trim().slice(0, 200);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  messageCount: totalMessages,
                  lastMessagePreview: preview,
                  updatedAt: Date.now(),
                }
              : c
          )
        );

        // Persist assistant message in background without blocking the UI
        if (user && !hadError && fullText.trim()) {
          void saveMessage(user.uid, {
            id: assistantMsgId,
            conversationId: convId,
            role: 'assistant',
            content: fullText,
            mode: activeMode,
          })
            .then(() =>
              updateConversationSummary(user.uid, convId, {
                title: convTitle,
                mode: activeMode,
                language: activeLang,
                messageCount: totalMessages,
                lastMessagePreview: preview,
              })
            )
            .catch((err) => {
              console.error('Failed to persist assistant message:', err);
            });
        }
      }
      return !hadError;
    },
    [preferences.autoSpeak, preferences.typographyMode, preferences.voiceEnabled, speakText, user]
  );

  const handleSend = async () => {
    const trimmed = inputValue.trim();
    if ((!trimmed && !attachment) || isGenerating || sendingRef.current) return;
    sendingRef.current = true;

    const currentAttachment = attachment;
    setInputValue('');
    setAttachment(null);

    let convId = activeConversationId;
    const convTitle =
      conversations.find((c) => c.id === convId)?.title ??
      deriveFallbackTitle(trimmed || currentAttachment?.name || 'New Chat');
    const isNewConv = !convId;

    if (!convId) {
      convId = generateSafeId('conv');
      const newRecord: ConversationRecord = {
        id: convId,
        ownerId: user?.uid ?? 'guest',
        title: convTitle,
        mode,
        language: preferences.language,
        messageCount: 1,
        lastMessagePreview: trimmed.slice(0, 200),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setActiveConversationId(convId);
      setConversations((prev) => [newRecord, ...prev]);
    }

    const userMsgId = generateSafeId('msg');
    const now = Date.now();
    const userMsg: ChatMessage = {
      id: userMsgId,
      ownerId: user?.uid ?? 'guest',
      conversationId: convId,
      role: 'user',
      content: trimmed || (currentAttachment ? `Please analyze ${currentAttachment.name}` : ''),
      attachmentName: currentAttachment?.name ?? '',
      attachmentMimeType: currentAttachment?.mimeType ?? '',
      attachmentPreviewUrl: currentAttachment?.previewUrl,
      attachmentBase64: currentAttachment?.base64,
      mode,
      createdAt: now,
      updatedAt: now,
    };

    const existingMsgs = messagesByConv[convId] ?? [];
    const nextHistory = [...existingMsgs, userMsg];

    setMessagesByConv((prev) => ({
      ...prev,
      [convId!]: nextHistory,
    }));

    // Persist conversation & user message in the background so Gemini answers instantly
    if (user) {
      const targetConvId = convId;
      const persistTask = isNewConv
        ? createConversation(user.uid, {
            id: targetConvId,
            title: convTitle,
            mode,
            language: preferences.language,
            lastMessagePreview: trimmed.slice(0, 200),
            messageCount: 1,
          }).then(() =>
            saveMessage(user.uid, {
              id: userMsgId,
              conversationId: targetConvId,
              role: 'user',
              content: userMsg.content,
              attachmentName: userMsg.attachmentName,
              attachmentMimeType: userMsg.attachmentMimeType,
              mode,
            })
          )
        : saveMessage(user.uid, {
            id: userMsgId,
            conversationId: targetConvId,
            role: 'user',
            content: userMsg.content,
            attachmentName: userMsg.attachmentName,
            attachmentMimeType: userMsg.attachmentMimeType,
            mode,
          });
      void persistTask.catch((err) => {
        console.error('Background Firestore save failed:', err);
      });
    }

    // Instant zero-quota restyling if user asks to redesign the most recent toolkit card
    const lastBundleMsg = [...existingMsgs].reverse().find((m) => m.role === 'assistant' && m.toolkitBundle);
    if (selectedToolkitTools.length === 0 && lastBundleMsg?.toolkitBundle) {
      const localRedesign = detectLocalRedesignCommand(trimmed, lastBundleMsg.toolkitBundle);
      if (localRedesign) {
        const nextBundle: InlineToolkitBundle = {
          ...lastBundleMsg.toolkitBundle,
          uiPrefs: {
            ...(lastBundleMsg.toolkitBundle.uiPrefs ?? {}),
            ...(localRedesign.stickyTheme ? { stickyTheme: localRedesign.stickyTheme } : {}),
            ...(localRedesign.notesStyle ? { notesStyle: localRedesign.notesStyle } : {}),
            ...(localRedesign.mindMapStyle ? { mindMapStyle: localRedesign.mindMapStyle } : {}),
            ...(localRedesign.paperTheme ? { paperTheme: localRedesign.paperTheme } : {}),
          },
        };
        saveInlineToolkitBundle(lastBundleMsg.id, nextBundle);
        const replyMsgId = generateSafeId('msg');
        const replyMsg: ChatMessage = {
          id: replyMsgId,
          ownerId: user?.uid ?? 'guest',
          conversationId: convId,
          role: 'assistant',
          content: localRedesign.message,
          attachmentName: '',
          attachmentMimeType: '',
          mode,
          createdAt: Date.now() + 1,
          updatedAt: Date.now() + 1,
        };
        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: (prev[convId!] ?? [])
            .map((m) => (m.id === lastBundleMsg.id ? { ...m, toolkitBundle: nextBundle } : m))
            .concat(replyMsg),
        }));
        sendingRef.current = false;
        return;
      }
    }

    // Inline Student Toolkit generation directly inside this chat thread (1 request for 1–4 tools!)
    if (selectedToolkitTools.length > 0 && trimmed) {
      const needsLogin =
        accessPolicy.studentToolsRequireLogin &&
        !user &&
        selectedToolkitTools.some((id) => id !== 'handwritten');
      if (needsLogin) {
        sendingRef.current = false;
        // Keep typed text & selected tools intact while prompting sign-in
        setInputValue(trimmed);
        openLoginPromptForTool({ tool: selectedToolkitTools[0] as StudentToolId, topic: trimmed });
        return;
      }

      const assistantMsgId = generateSafeId('msg');
      const placeholder: ChatMessage = {
        id: assistantMsgId,
        ownerId: user?.uid ?? 'guest',
        conversationId: convId,
        role: 'assistant',
        content: '',
        attachmentName: '',
        attachmentMimeType: '',
        mode,
        createdAt: now + 1,
        updatedAt: now + 1,
        isStreaming: true,
      };
      setMessagesByConv((prev) => ({
        ...prev,
        [convId!]: [...nextHistory, placeholder],
      }));
      setIsGenerating(true);
      setThinkingPhase('preparing');

      try {
        const directives = parseToolkitPromptDirectives(trimmed);
        const headers = await getAuthHeaders({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        });
        const res = await fetch('/api/student/toolkit-batch', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            tools: selectedToolkitTools,
            topic: trimmed,
            medium: studentContext.medium,
            level: directives.studentClass || studentContext.level,
            subject: directives.subject,
            detailLevel: directives.detailLevel,
            difficulty: directives.difficulty,
            totalMarks: directives.totalMarks,
            stickyCount: directives.stickyCount,
            handwrittenPages: directives.handwrittenPages,
            flashcardCount: directives.flashcardCount,
            quizCount: directives.quizCount,
            stylePreference: directives.stylePreference,
            paperTheme: directives.paperTheme,
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          tools?: ToolkitCatalogId[];
          results?: Record<string, Record<string, unknown>>;
          errors?: Record<string, string>;
          error?: string;
          code?: string;
          quota?: ImageQuotaStatus;
        };

        if (payload.quota) {
          setHandwrittenQuota(payload.quota);
        }

        if (!res.ok || !payload.results) {
          const errMsg = payload.error || 'Could not generate study materials. Please try again.';
          if (payload.code === 'AUTH_REQUIRED') {
            openLoginPromptForTool({ tool: selectedToolkitTools[0] as StudentToolId, topic: trimmed });
          }
          setMessagesByConv((prev) => ({
            ...prev,
            [convId!]: (prev[convId!] ?? []).map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: errMsg, isStreaming: false, isError: true, updatedAt: Date.now() }
                : m
            ),
          }));
          return;
        }

        // Normalize sticky notes so edit/delete/color picker work with stable IDs
        const rawResults = payload.results;
        const normalizedResults: InlineToolkitBundle['results'] = {
          ...(rawResults['short-notes'] ? { 'short-notes': rawResults['short-notes'] as unknown as InlineToolkitBundle['results']['short-notes'] } : {}),
          ...(rawResults['assignment-builder'] ? { 'assignment-builder': rawResults['assignment-builder'] as unknown as InlineToolkitBundle['results']['assignment-builder'] } : {}),
          ...(rawResults['sticky-notes']
            ? {
                'sticky-notes': {
                  notes: normalizeStickyNotesList(rawResults['sticky-notes'].notes, directives.subject),
                  theme: directives.stickyTheme ?? 'pastel',
                },
              }
            : {}),
          ...(rawResults.mindmap ? { mindmap: rawResults.mindmap as unknown as InlineToolkitBundle['results']['mindmap'] } : {}),
          ...(rawResults.flashcards ? { flashcards: rawResults.flashcards as unknown as InlineToolkitBundle['results']['flashcards'] } : {}),
          ...(rawResults.quiz ? { quiz: rawResults.quiz as unknown as InlineToolkitBundle['results']['quiz'] } : {}),
          ...(rawResults['question-paper'] ? { 'question-paper': rawResults['question-paper'] as unknown as InlineToolkitBundle['results']['question-paper'] } : {}),
          ...(rawResults['study-planner'] ? { 'study-planner': rawResults['study-planner'] as unknown as InlineToolkitBundle['results']['study-planner'] } : {}),
          ...(rawResults.handwritten ? { handwritten: rawResults.handwritten as unknown as InlineToolkitBundle['results']['handwritten'] } : {}),
        };

        const bundle: InlineToolkitBundle = {
          version: 1,
          topic: trimmed,
          prompt: trimmed,
          medium: studentContext.medium === 'hi' ? 'hi' : 'en',
          level: directives.studentClass || studentContext.level,
          tools: payload.tools ?? selectedToolkitTools,
          results: normalizedResults,
          errors: payload.errors,
          uiPrefs: {
            stickyTheme: directives.stickyTheme ?? 'pastel',
            notesStyle: directives.notesStyle ?? 'clean',
            mindMapStyle: directives.mindMapStyle ?? 'classic',
            paperTheme: directives.paperTheme ?? 'classic-ruled',
          },
          generatedAt: Date.now(),
        };

        saveInlineToolkitBundle(assistantMsgId, bundle);
        const summaryText = formatToolkitResultSummary(bundle);

        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: (prev[convId!] ?? []).map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: summaryText,
                  toolkitBundle: bundle,
                  isStreaming: false,
                  updatedAt: Date.now(),
                }
              : m
          ),
        }));

        if (user) {
          void saveMessage(user.uid, {
            id: assistantMsgId,
            conversationId: convId,
            role: 'assistant',
            content: summaryText,
            mode,
          })
            .then(() =>
              updateConversationSummary(user.uid, convId, {
                title: convTitle,
                mode,
                language: preferences.language,
                messageCount: nextHistory.length + 1,
                lastMessagePreview: summaryText.slice(0, 200),
              })
            )
            .catch(() => {});
        }
      } catch {
        setMessagesByConv((prev) => ({
          ...prev,
          [convId!]: (prev[convId!] ?? []).map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: 'Network error while generating study materials. This failed request did not count against your daily limit.',
                  isStreaming: false,
                  isError: true,
                  updatedAt: Date.now(),
                }
              : m
          ),
        }));
      } finally {
        setIsGenerating(false);
        setThinkingPhase(null);
        sendingRef.current = false;
      }
      return;
    }

    try {
      const ok = await streamAssistantTurn(convId, nextHistory, mode, preferences.language, convTitle);
      if (!ok) {
        // Restore prompt & attachment only if the user hasn't started typing something new
        setInputValue((cur) => (cur.trim() ? cur : trimmed));
        if (currentAttachment) {
          setAttachment((cur) => cur ?? currentAttachment);
        }
      }
    } finally {
      sendingRef.current = false;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleRegenerate = async () => {
    if (!activeConversationId || isGenerating) return;
    const msgs = messagesByConv[activeConversationId] ?? [];
    if (msgs.length === 0) return;

    const trimmed =
      msgs[msgs.length - 1]?.role === 'assistant' ? msgs.slice(0, -1) : msgs;
    if (trimmed.length === 0) return;

    setMessagesByConv((prev) => ({ ...prev, [activeConversationId]: trimmed }));
    const convTitle =
      conversations.find((c) => c.id === activeConversationId)?.title ?? 'Chat';
    await streamAssistantTurn(
      activeConversationId,
      trimmed,
      mode,
      preferences.language,
      convTitle
    );
  };

  const handleEditMessage = async (msgId: string, newContent: string) => {
    if (!activeConversationId || isGenerating) return;
    const msgs = messagesByConv[activeConversationId] ?? [];
    const idx = msgs.findIndex((m) => m.id === msgId);
    if (idx === -1) return;

    const updatedUserMsg: ChatMessage = {
      ...msgs[idx],
      content: newContent,
      updatedAt: Date.now(),
    };
    const truncated = [...msgs.slice(0, idx), updatedUserMsg];
    setMessagesByConv((prev) => ({ ...prev, [activeConversationId]: truncated }));

    if (user) {
      void updateMessageContent(user.uid, activeConversationId, msgId, newContent).catch(
        () => {}
      );
    }

    const convTitle =
      conversations.find((c) => c.id === activeConversationId)?.title ?? 'Chat';
    await streamAssistantTurn(
      activeConversationId,
      truncated,
      mode,
      preferences.language,
      convTitle
    );
  };

  const handleSelectPrompt = (promptMode: SolverMode, text: string) => {
    setMode(promptMode);
    setInputValue(text);
    setActiveView('chat');
  };

  const handleQuickIdentitySearch = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed || sendingRef.current) return;
      abortRef.current?.abort();
      setActiveView('chat');
      setInputValue('');
      setAttachment(null);
      sendingRef.current = true;

      const convId = generateSafeId('conv');
      const convTitle = deriveFallbackTitle(trimmed);
      const now = Date.now();
      const newRecord: ConversationRecord = {
        id: convId,
        ownerId: user?.uid ?? 'guest',
        title: convTitle,
        mode,
        language: preferences.language,
        messageCount: 1,
        lastMessagePreview: trimmed.slice(0, 200),
        createdAt: now,
        updatedAt: now,
      };
      const userMsg: ChatMessage = {
        id: generateSafeId('msg'),
        ownerId: user?.uid ?? 'guest',
        conversationId: convId,
        role: 'user',
        content: trimmed,
        attachmentName: '',
        attachmentMimeType: '',
        mode,
        createdAt: now,
        updatedAt: now,
      };

      setActiveConversationId(convId);
      setConversations((prev) => [newRecord, ...prev]);
      setMessagesByConv((prev) => ({ ...prev, [convId]: [userMsg] }));

      try {
        await streamAssistantTurn(convId, [userMsg], mode, preferences.language, convTitle);
      } finally {
        sendingRef.current = false;
      }
    },
    [mode, preferences.language, streamAssistantTurn, user?.uid]
  );

  const handleSaveSvgProject = async (
    project: { id: string; title: string; prompt: string; svgContent: string },
    exists: boolean
  ) => {
    if (!user) return;
    await saveSvgProject(user.uid, project, exists);
    const updated = await listSvgProjects(user.uid);
    setSvgProjects(updated);
  };

  const handleDeleteSvgProject = async (projectId: string) => {
    if (!user) return;
    try {
      await deleteSvgProject(user.uid, projectId);
      setSvgProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err) {
      console.error('Failed to delete SVG project:', err);
      showToast('Could not delete this SVG project right now. Please try again.');
    }
  };

  const activeMessages = activeConversationId
    ? messagesByConv[activeConversationId] ?? []
    : [];
  const activeTitle =
    conversations.find((c) => c.id === activeConversationId)?.title ?? 'Your AI';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#FAF8FF] dark:bg-[#080D1A]">
      <Sidebar
        isOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        activeView={activeView}
        onSelectView={setActiveView}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(id) => void handleSelectConversation(id)}
        onNewChat={handleNewChat}
        onRenameConversation={(id, title) => void handleRenameConversation(id, title)}
        onDeleteConversation={(id) => void handleDeleteConversation(id)}
        user={user}
        authReady={authReady}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        language={preferences.language}
        medium={studentContext.medium}
        isSigningIn={isSigningIn}
        onOpenToolkit={handleOpenToolkitFromSidebar}
        studentToolsRequireLogin={accessPolicy.studentToolsRequireLogin}
        onSearchSuggestionSelect={(q) => void handleQuickIdentitySearch(q)}
      />

      <div className="flex-1 min-w-0 flex flex-col relative">
        {authToast && (
          <div
            role="status"
            className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#131C30] px-4 py-3 text-xs text-slate-800 dark:text-slate-100 shadow-lg"
          >
            {authToast}
          </div>
        )}

        {activeView === 'chat' && (
          <ChatView
            messages={activeMessages}
            conversationTitle={activeTitle}
            inputValue={inputValue}
            onInputChange={setInputValue}
            onSend={() => void handleSend()}
            onStop={handleStop}
            onRegenerate={() => void handleRegenerate()}
            onEditMessage={(id, content) => void handleEditMessage(id, content)}
            onClearCurrentChat={handleClearCurrentChat}
            isGenerating={isGenerating}
            thinkingPhase={thinkingPhase}
            mode={mode}
            onModeChange={setMode}
            typographyMode={preferences.typographyMode}
            onTypographyModeChange={handleTypographyModeChange}
            language={preferences.language}
            onLanguageChange={(l) => handleGlobalMediumChange(l)}
            medium={studentContext.medium}
            onMediumChange={handleGlobalMediumChange}
            studentLevel={studentContext.level}
            onStudentLevelChange={handleGlobalLevelChange}
            theme={preferences.theme}
            onToggleTheme={() =>
              handleUpdatePreferences({
                theme: preferences.theme === 'dark' ? 'light' : 'dark',
              })
            }
            voiceEnabled={preferences.voiceEnabled}
            voiceRate={preferences.voiceRate}
            onVoiceRateChange={(rate) => handleUpdatePreferences({ voiceRate: rate })}
            showSuggestedPrompts={preferences.showSuggestedPrompts}
            attachment={attachment}
            onAttach={setAttachment}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onSelectPrompt={handleSelectPrompt}
            speakingMessageId={voicePlayer.activeId}
            voicePlaybackStatus={voicePlayer.playbackStatus}
            voiceAudioSource={voicePlayer.audioSource}
            voiceCanReplay={voicePlayer.canReplay}
            onToggleSpeak={speakText}
            onPauseVoice={voicePlayer.pause}
            onResumeVoice={voicePlayer.resume}
            onStopVoice={voicePlayer.stop}
            onReplayVoice={voicePlayer.replay}
            onOpenTool={handleOpenTool}
            onOpenHandwrittenStudio={() => setActiveView('handwritten')}
            selectedToolkitTools={selectedToolkitTools}
            onToggleToolkitTool={handleToggleToolkitTool}
            onRemoveToolkitTool={handleRemoveToolkitTool}
            onClearToolkitTools={handleClearToolkitTools}
            toolkitSelectionError={toolkitSelectionError}
            onDismissToolkitError={() => setToolkitSelectionError(null)}
            openToolkitPanelTick={openToolkitPanelTick}
            onUpdateToolkitBundle={handleUpdateToolkitBundle}
            imageQuota={handwrittenQuota}
            isSignedIn={Boolean(user)}
            studentToolsRequireLogin={accessPolicy.studentToolsRequireLogin}
          />
        )}

        {activeView === 'explore' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <ExploreView
              language={preferences.language}
              onStartMode={(m, prefill) => {
                handleNewChat();
                setMode(m);
                if (prefill) setInputValue(prefill);
              }}
              onOpenHandwrittenStudio={() => setActiveView('handwritten')}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            />
          </Suspense>
        )}

        {activeView === 'handwritten' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <HandwrittenStudioView
              language={preferences.language}
              medium={studentContext.medium}
              studentLevel={studentContext.level}
              uid={user?.uid ?? null}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
              initialMode={handwrittenLaunch?.mode}
              initialText={handwrittenLaunch?.text}
              initialTitle={handwrittenLaunch?.title}
              initialSubject={handwrittenLaunch?.subject}
              quota={handwrittenQuota}
              onQuotaUpdate={setHandwrittenQuota}
            />
          </Suspense>
        )}

        {activeView === 'video' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <ExploreView
              language={preferences.language}
              onStartMode={(m, prefill) => {
                handleNewChat();
                setMode(m);
                if (prefill) setInputValue(prefill);
              }}
              onOpenHandwrittenStudio={() => setActiveView('handwritten')}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            />
          </Suspense>
        )}

        {SVG_STUDIO_ENABLED && activeView === 'studio' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <SvgStudioView
              language={preferences.language}
              user={user}
              savedProjects={svgProjects}
              onSaveProject={handleSaveSvgProject}
              onDeleteProject={handleDeleteSvgProject}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
              imageQuota={imageQuota}
              onQuotaUpdate={setImageQuota}
              accessPolicy={accessPolicy}
            />
          </Suspense>
        )}

        {activeView === 'settings' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <SettingsView
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              user={user}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void handleSignOut()}
              onClearHistory={handleClearHistory}
              conversationCount={conversations.length}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
              isAdmin={isAdmin}
              accessPolicy={accessPolicy}
              onSaveAccessPolicy={handleSaveAccessPolicy}
              voiceStatus={voicePlayer.voiceStatus}
              voiceStatusLoading={voicePlayer.statusLoading}
              onRefreshVoiceStatus={voicePlayer.refreshVoiceStatus}
              voicePlaybackStatus={voicePlayer.playbackStatus}
              voiceActiveId={voicePlayer.activeId}
              voiceError={voicePlayer.error}
              voiceProgress={voicePlayer.progress}
              voiceAudioSource={voicePlayer.audioSource}
              voiceDetectedLanguage={voicePlayer.detectedLanguageLabel}
              voiceFallbackNotice={voicePlayer.fallbackNotice}
              voiceCanReplay={voicePlayer.canReplay}
              onPlayVoiceText={voicePlayer.playText}
              onPauseVoice={voicePlayer.pause}
              onResumeVoice={voicePlayer.resume}
              onStopVoice={voicePlayer.stop}
              onReplayVoice={voicePlayer.replay}
            />
          </Suspense>
        )}

        {activeView === 'help' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <HelpView
              language={preferences.language}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            />
          </Suspense>
        )}
      </div>

      {toolkitOpen && (
        <Suspense fallback={null}>
          <StudentToolkitModal
            open={toolkitOpen}
            onClose={() => setToolkitOpen(false)}
            activeTool={activeTool}
            onSelectTool={(tool) => {
              setActiveTool(tool);
              setToolLaunchPayload((prev) => (prev?.tool === tool ? prev : null));
            }}
            launchPayload={toolLaunchPayload}
            language={preferences.language}
            uid={user?.uid ?? null}
            isSignedIn={Boolean(user)}
            accessPolicy={accessPolicy}
            onRequireLogin={(tool) =>
              openLoginPromptForTool({ tool: tool ?? 'question-paper' })
            }
            quota={handwrittenQuota}
            onQuotaUpdate={setHandwrittenQuota}
            onSendToChat={handleSendToolOutputToChat}
            medium={studentContext.medium}
            studentLevel={studentContext.level}
            onMediumChange={handleGlobalMediumChange}
            onLevelChange={handleGlobalLevelChange}
            onOpenAssignmentBuilder={() => {
              setToolkitOpen(false);
              setHandwrittenLaunch({
                title: '',
                subject: '',
                mode: 'assignment',
                text: '',
              });
              setActiveView('handwritten');
            }}
          />
        </Suspense>
      )}

      <LoginPromptModal
        open={loginPromptOpen}
        onClose={() => {
          setLoginPromptOpen(false);
          setLoginPromptError(null);
          pendingToolRef.current = null;
        }}
        onSignIn={() => void handleSignIn()}
        isSigningIn={isSigningIn}
        language={preferences.language}
        featureLabel={loginFeatureLabel}
        errorMessage={loginPromptError}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
