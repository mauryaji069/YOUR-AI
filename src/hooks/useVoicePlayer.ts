import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceServiceStatus } from '../types';
import {
  DEFAULT_VOICE_NAME,
  detectSpeechLanguage,
  findBestBrowserVoice,
  GEMINI_TTS_MODEL,
  GEMINI_VOICES,
  normalizeVoiceName,
  sanitizeTextForSpeech,
  type GeminiVoiceName,
} from '../utils/voiceConfig';

export type VoicePlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
export type VoiceAudioSource = 'gemini-tts' | 'browser-fallback' | null;

export interface PlayVoiceOptions {
  voiceName?: GeminiVoiceName;
  speed?: number;
  languageHint?: 'en' | 'hi';
  allowFallback?: boolean;
  forceRefresh?: boolean;
}

const MAX_CLIENT_AUDIO_CACHE = 24;

export function useVoicePlayer(
  defaultSpeed: number = 1.0,
  defaultVoice: GeminiVoiceName = DEFAULT_VOICE_NAME
) {
  const [voiceStatus, setVoiceStatus] = useState<VoiceServiceStatus>({
    provider: 'gemini-tts',
    configured: true,
    modelId: GEMINI_TTS_MODEL,
    defaultVoice: DEFAULT_VOICE_NAME,
    verified: false,
    voices: GEMINI_VOICES,
    supportedLanguages: ['English', 'Hindi', 'Urdu', 'Hinglish'],
    pricingNote:
      'Uses Gemini 3.8 Flash-Lite TTS (prebuilt voices). Free-tier limits apply; production usage is billed on Google AI.',
  });
  const [statusLoading, setStatusLoading] = useState(false);

  const [playbackStatus, setPlaybackStatus] = useState<VoicePlaybackStatus>('idle');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioSource, setAudioSource] = useState<VoiceAudioSource>(null);
  const [detectedLanguageLabel, setDetectedLanguageLabel] = useState<string | null>(null);
  const [activeVoiceName, setActiveVoiceName] = useState<GeminiVoiceName>(defaultVoice);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [canReplay, setCanReplay] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const speechUtterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const lastPlaybackRef = useRef<{
    text: string;
    id: string;
    options: PlayVoiceOptions;
  } | null>(null);
  const blobCacheRef = useRef<Map<string, { blob: Blob; languageLabel: string; voice: GeminiVoiceName }>>(
    new Map()
  );
  const activeRequestKeyRef = useRef<string | null>(null);

  const cancelBrowserSpeech = useCallback(() => {
    speechUtterRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore synthesis cancel errors
      }
    }
  }, []);

  const cleanupAudio = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    activeRequestKeyRef.current = null;
    cancelBrowserSpeech();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onloadedmetadata = null;
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setCurrentTime(0);
    setDuration(0);
  }, [cancelBrowserSpeech]);

  const refreshVoiceStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/voice/status', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as Partial<VoiceServiceStatus>;
      if (data.modelId) {
        setVoiceStatus({
          provider: 'gemini-tts',
          configured: Boolean(data.configured),
          modelId: data.modelId,
          defaultVoice: normalizeVoiceName(data.defaultVoice),
          verified: Boolean(data.verified),
          voices: Array.isArray(data.voices) && data.voices.length > 0 ? data.voices : GEMINI_VOICES,
          supportedLanguages: Array.isArray(data.supportedLanguages)
            ? data.supportedLanguages
            : ['English', 'Hindi', 'Urdu', 'Hinglish'],
          pricingNote:
            data.pricingNote ||
            'Uses Gemini 3.8 Flash-Lite TTS (prebuilt voices). Free-tier limits apply; production usage is billed on Google AI.',
          message: data.message,
        });
      }
    } catch {
      // Keep last known status
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshVoiceStatus();
    return () => cleanupAudio();
  }, [refreshVoiceStatus, cleanupAudio]);

  const stop = useCallback(() => {
    cleanupAudio();
    setPlaybackStatus('idle');
    setActiveId(null);
    setError(null);
    setAudioSource(null);
  }, [cleanupAudio]);

  const pause = useCallback(() => {
    if (audioSource === 'browser-fallback') {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.pause();
          setPlaybackStatus('paused');
        } catch {
          // ignore
        }
      }
      return;
    }
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setPlaybackStatus('paused');
    }
  }, [audioSource]);

  const resume = useCallback(async () => {
    if (audioSource === 'browser-fallback') {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.resume();
          setPlaybackStatus('playing');
          setError(null);
        } catch {
          setError('Could not resume browser fallback voice. Click Replay.');
          setPlaybackStatus('error');
        }
      }
      return;
    }
    if (audioRef.current && audioRef.current.paused) {
      try {
        await audioRef.current.play();
        setPlaybackStatus('playing');
        setError(null);
      } catch {
        setError('Audio playback could not resume. Click Play or Replay.');
        setPlaybackStatus('error');
      }
    }
  }, [audioSource]);

  const playBlob = useCallback(
    async (
      blob: Blob,
      speed: number,
      voiceName: GeminiVoiceName,
      languageLabel: string,
      id: string,
      signal: AbortSignal
    ): Promise<{ ok: boolean; error?: string }> => {
      if (signal.aborted) return { ok: false };
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;

      const audio = new Audio(url);
      audio.preload = 'auto';
      audioRef.current = audio;

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration)) setDuration(audio.duration);
      };
      audio.ontimeupdate = () => {
        setCurrentTime(audio.currentTime || 0);
      };
      audio.onended = () => {
        setPlaybackStatus('idle');
        setCurrentTime(0);
        setCanReplay(true);
        cleanupAudio();
      };
      audio.onerror = () => {
        const msg = 'Could not decode or play the generated WAV audio in this browser.';
        setError(msg);
        setPlaybackStatus('error');
        cleanupAudio();
      };

      audio.playbackRate = Math.min(1.5, Math.max(0.75, speed));
      setAudioSource('gemini-tts');
      setActiveVoiceName(voiceName);
      setDetectedLanguageLabel(languageLabel);
      setFallbackNotice(null);
      setActiveId(id);

      try {
        await audio.play();
        setPlaybackStatus('playing');
        setCanReplay(true);
        return { ok: true };
      } catch {
        cleanupAudio();
        const msg =
          'Audio playback was blocked by your browser permissions. Click Play again to listen.';
        setError(msg);
        setPlaybackStatus('error');
        return { ok: false, error: msg };
      }
    },
    [cleanupAudio]
  );

  const playBrowserFallback = useCallback(
    (
      text: string,
      id: string,
      bcp47: string,
      languageLabel: string,
      speed: number,
      reason: string
    ): { ok: boolean; error?: string } => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        const msg = `${reason} Browser speech synthesis is not available on this device.`;
        setError(msg);
        setPlaybackStatus('error');
        return { ok: false, error: msg };
      }

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = bcp47;
        utter.rate = Math.min(1.5, Math.max(0.75, speed));
        const voices = window.speechSynthesis.getVoices();
        const bestVoice = findBestBrowserVoice(voices, bcp47);
        if (bestVoice) utter.voice = bestVoice;

        utter.onend = () => {
          setPlaybackStatus('idle');
          setCurrentTime(0);
          setCanReplay(true);
          speechUtterRef.current = null;
        };
        utter.onerror = () => {
          setError('Browser fallback voice failed to play this text.');
          setPlaybackStatus('error');
          speechUtterRef.current = null;
        };

        speechUtterRef.current = utter;
        setActiveId(id);
        setAudioSource('browser-fallback');
        setDetectedLanguageLabel(languageLabel);
        setFallbackNotice(
          `${reason} Playing with your device's built-in browser voice (fallback — quality and language support may vary).`
        );
        setError(null);
        setPlaybackStatus('playing');
        setCanReplay(true);
        window.speechSynthesis.speak(utter);
        return { ok: true };
      } catch {
        const msg = `${reason} Browser fallback playback could not start.`;
        setError(msg);
        setPlaybackStatus('error');
        return { ok: false, error: msg };
      }
    },
    []
  );

  const playText = useCallback(
    async (
      text: string,
      id: string,
      optionsOrSpeed?: number | PlayVoiceOptions
    ): Promise<{ ok: boolean; error?: string }> => {
      const options: PlayVoiceOptions =
        typeof optionsOrSpeed === 'number'
          ? { speed: optionsOrSpeed }
          : optionsOrSpeed ?? {};

      const cleaned = sanitizeTextForSpeech(text, 3500);
      if (!cleaned) {
        const msg = 'Please enter some text to generate speech.';
        setError(msg);
        setPlaybackStatus('error');
        return { ok: false, error: msg };
      }

      const targetVoice = normalizeVoiceName(options.voiceName ?? defaultVoice);
      const targetSpeed = Math.min(1.5, Math.max(0.75, options.speed ?? defaultSpeed ?? 1.0));
      const langInfo = detectSpeechLanguage(cleaned, options.languageHint ?? 'en');
      const allowFallback = options.allowFallback !== false;

      if (!langInfo.supported) {
        const msg =
          langInfo.unsupportedReason ||
          'This language or script is not supported by the selected Gemini TTS voice.';
        cleanupAudio();
        setActiveId(id);
        setError(msg);
        setDetectedLanguageLabel(langInfo.label);
        setPlaybackStatus('error');
        return { ok: false, error: msg };
      }

      // Resume cleanly if clicking Play on the same paused clip
      if (
        !options.forceRefresh &&
        activeId === id &&
        playbackStatus === 'paused' &&
        (audioRef.current || audioSource === 'browser-fallback')
      ) {
        await resume();
        return { ok: true };
      }

      const paceBucket = targetSpeed >= 1.2 ? 'fast' : targetSpeed <= 0.85 ? 'slow' : 'normal';
      const cacheKey = `${GEMINI_TTS_MODEL}|${targetVoice}|${langInfo.bcp47}|${paceBucket}|${cleaned}`;

      // Deduplicate rapid repeated clicks while the exact same request is already in flight
      if (playbackStatus === 'loading' && activeRequestKeyRef.current === cacheKey) {
        return { ok: true };
      }

      lastPlaybackRef.current = { text, id, options: { ...options, voiceName: targetVoice, speed: targetSpeed } };

      cleanupAudio();
      setActiveId(id);
      setActiveVoiceName(targetVoice);
      setDetectedLanguageLabel(langInfo.label);
      setError(null);
      setFallbackNotice(null);

      // Instant client-side cache hit (zero duplicate server/API requests!)
      const cached = !options.forceRefresh ? blobCacheRef.current.get(cacheKey) : undefined;
      if (cached) {
        const controller = new AbortController();
        abortRef.current = controller;
        return playBlob(cached.blob, targetSpeed, cached.voice, cached.languageLabel, id, controller.signal);
      }

      setPlaybackStatus('loading');
      activeRequestKeyRef.current = cacheKey;
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/voice/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            text: cleaned,
            voice: targetVoice,
            speed: targetSpeed,
            languageHint: options.languageHint ?? 'en',
          }),
        });

        if (controller.signal.aborted) {
          return { ok: false };
        }

        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as {
            error?: string;
            code?: string;
            fallbackRecommended?: boolean;
          };
          const msg = payload.error || 'Gemini TTS voice generation failed.';
          activeRequestKeyRef.current = null;

          if (allowFallback && payload.fallbackRecommended !== false && res.status !== 400 && res.status !== 422) {
            return playBrowserFallback(cleaned, id, langInfo.bcp47, langInfo.label, targetSpeed, msg);
          }

          setError(msg);
          setPlaybackStatus('error');
          return { ok: false, error: msg };
        }

        const headerLangLabel = res.headers.get('X-Voice-Language-Label') || langInfo.label;
        const blob = await res.blob();
        activeRequestKeyRef.current = null;
        if (controller.signal.aborted) return { ok: false };
        if (blob.size < 44) {
          if (allowFallback) {
            return playBrowserFallback(
              cleaned,
              id,
              langInfo.bcp47,
              headerLangLabel,
              targetSpeed,
              'Gemini TTS returned empty audio.'
            );
          }
          const msg = 'Generated audio was empty. Please try again.';
          setError(msg);
          setPlaybackStatus('error');
          return { ok: false, error: msg };
        }

        // Store in bounded client LRU cache
        if (blobCacheRef.current.size >= MAX_CLIENT_AUDIO_CACHE) {
          const oldestKey = blobCacheRef.current.keys().next().value;
          if (oldestKey) blobCacheRef.current.delete(oldestKey);
        }
        blobCacheRef.current.set(cacheKey, {
          blob,
          languageLabel: headerLangLabel,
          voice: targetVoice,
        });

        return await playBlob(blob, targetSpeed, targetVoice, headerLangLabel, id, controller.signal);
      } catch (err) {
        activeRequestKeyRef.current = null;
        if ((err as { name?: string })?.name === 'AbortError') {
          return { ok: false };
        }
        const netMsg = 'Network error while reaching the Gemini voice service.';
        if (allowFallback) {
          return playBrowserFallback(cleaned, id, langInfo.bcp47, langInfo.label, targetSpeed, netMsg);
        }
        setError(netMsg);
        setPlaybackStatus('error');
        return { ok: false, error: netMsg };
      }
    },
    [
      activeId,
      audioSource,
      cleanupAudio,
      defaultSpeed,
      defaultVoice,
      playBlob,
      playBrowserFallback,
      playbackStatus,
      resume,
    ]
  );

  const replay = useCallback(async () => {
    const last = lastPlaybackRef.current;
    if (!last) return;
    await playText(last.text, last.id, { ...last.options, forceRefresh: false });
  }, [playText]);

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return {
    voiceStatus,
    statusLoading,
    refreshVoiceStatus,
    playbackStatus,
    activeId,
    activeVoiceName,
    audioSource,
    detectedLanguageLabel,
    fallbackNotice,
    canReplay,
    error,
    currentTime,
    duration,
    progress,
    playText,
    pause,
    resume,
    stop,
    replay,
  };
}
