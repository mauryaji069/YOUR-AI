/**
 * Gemini TTS voice catalog, multilingual language detection, and speech
 * formatting utilities for Your AI Nova.
 *
 * Uses Google's prebuilt Gemini TTS voices (NOT custom voice IDs) on the
 * server-side v1beta Interactions API (`gemini-3.8-flash-lite-tts`).
 */

export const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

export type GeminiVoiceName = 'Achird' | 'Algieba' | 'Charon' | 'Kore' | 'Zephyr';

export interface GeminiVoiceOption {
  name: GeminiVoiceName;
  label: string;
  styleTag: string;
  genderHint: 'Male' | 'Female' | 'Neutral';
  description: string;
  descriptionHi: string;
  stylePrompt: string;
}

export const DEFAULT_VOICE_NAME: GeminiVoiceName = 'Achird';

export const GEMINI_VOICES: readonly GeminiVoiceOption[] = [
  {
    name: 'Achird',
    label: 'Achird',
    styleTag: 'Friendly',
    genderHint: 'Male',
    description: 'Friendly, warm, natural male voice (Primary)',
    descriptionHi: 'मित्रवत, सहज और स्वाभाविक पुरुष आवाज़ (प्राथमिक)',
    stylePrompt: 'Friendly, warm, natural male voice with clear pronunciation and relaxed conversational pauses',
  },
  {
    name: 'Algieba',
    label: 'Algieba',
    styleTag: 'Smooth',
    genderHint: 'Male',
    description: 'Smooth, calm, relaxed male voice',
    descriptionHi: 'स्मूद, शांत और संतुलित आवाज़',
    stylePrompt: 'Smooth, calm, composed voice with gentle rhythm and clear articulation',
  },
  {
    name: 'Charon',
    label: 'Charon',
    styleTag: 'Informative',
    genderHint: 'Male',
    description: 'Clear, informative, measured teaching voice',
    descriptionHi: 'स्पष्ट, जानकारीपूर्ण और सटीक आवाज़',
    stylePrompt: 'Clear, informative, measured narrator voice ideal for explaining concepts step by step',
  },
  {
    name: 'Kore',
    label: 'Kore',
    styleTag: 'Firm',
    genderHint: 'Female',
    description: 'Firm, confident, articulate voice',
    descriptionHi: 'दृढ़, आत्मविश्वास भरी और साफ़ आवाज़',
    stylePrompt: 'Firm, confident, articulate voice with crisp pauses and steady pacing',
  },
  {
    name: 'Zephyr',
    label: 'Zephyr',
    styleTag: 'Bright',
    genderHint: 'Female',
    description: 'Bright, upbeat, energetic voice',
    descriptionHi: 'जीवंत, उज्ज्वल और ऊर्जावान आवाज़',
    stylePrompt: 'Bright, upbeat, cheerful voice with natural intonation and lively pacing',
  },
] as const;

export const MULTILINGUAL_TEST_SAMPLES = [
  { id: 'en', label: 'English', text: 'Hello, welcome to Your AI Nova.' },
  { id: 'hi', label: 'Hindi', text: 'नमस्ते! आपका स्वागत है।' },
  { id: 'ur', label: 'Urdu', text: 'السلام علیکم، آپ کیسے ہیں؟' },
  { id: 'hinglish', label: 'Hinglish', text: 'Hello! आज हम एक नया topic सीखेंगे।' },
] as const;

export const VOICE_STORAGE_PREFIX = 'yourai_voice_name_v1:';

export function isSupportedVoiceName(value: unknown): value is GeminiVoiceName {
  return (
    typeof value === 'string' &&
    GEMINI_VOICES.some((v) => v.name === value)
  );
}

export function normalizeVoiceName(value: unknown): GeminiVoiceName {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const matched = GEMINI_VOICES.find((v) => v.name.toLowerCase() === trimmed.toLowerCase());
    if (matched) return matched.name;
  }
  return DEFAULT_VOICE_NAME;
}

export function getVoiceOption(value: unknown): GeminiVoiceOption {
  const name = normalizeVoiceName(value);
  return GEMINI_VOICES.find((v) => v.name === name) ?? GEMINI_VOICES[0];
}

export function getVoiceStorageKey(uid: string | null): string {
  return `${VOICE_STORAGE_PREFIX}${uid || 'guest'}`;
}

export function loadSavedVoiceName(uid: string | null): GeminiVoiceName {
  if (typeof window === 'undefined') return DEFAULT_VOICE_NAME;
  try {
    const saved = window.localStorage.getItem(getVoiceStorageKey(uid));
    return normalizeVoiceName(saved);
  } catch {
    return DEFAULT_VOICE_NAME;
  }
}

export function saveVoiceNameLocal(uid: string | null, name: GeminiVoiceName): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getVoiceStorageKey(uid), normalizeVoiceName(name));
  } catch {
    // ignore storage quota errors
  }
}

export interface DetectedSpeechLanguage {
  bcp47: string;
  label: string;
  isHinglish: boolean;
  supported: boolean;
  unsupportedReason?: string;
}

const HINGLISH_HINT_WORDS = new Set([
  'namaste', 'namaskar', 'aap', 'aapka', 'aapki', 'tum', 'tumhara', 'tumhe', 'kaise', 'kaisi',
  'kya', 'kyun', 'kahan', 'kab', 'kaun', 'aaj', 'kal', 'hum', 'mera', 'meri', 'nahi', 'haan',
  'bahut', 'accha', 'theek', 'sikhenge', 'seekhenge', 'samjhe', 'batao', 'bataiye', 'padhai',
  'shukriya', 'dhanyawad', 'dost', 'yaar', 'bhai', 'chalo', 'karo', 'karein', 'hoga', 'hai',
  'hain', 'tha', 'thi', 'raha', 'rahi', 'kuch', 'sab', 'apna', 'apne', 'iske', 'uske',
]);

// Known scripts supported by Gemini 3.8 multilingual TTS
const SCRIPT_RULES: ReadonlyArray<{
  re: RegExp;
  bcp47: string;
  label: string;
}> = [
  { re: /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g, bcp47: 'ur-PK', label: 'Urdu' },
  { re: /[\u0900-\u097F]/g, bcp47: 'hi-IN', label: 'Hindi' },
  { re: /[\u0980-\u09FF]/g, bcp47: 'bn-IN', label: 'Bengali' },
  { re: /[\u0A00-\u0A7F]/g, bcp47: 'pa-IN', label: 'Punjabi' },
  { re: /[\u0A80-\u0AFF]/g, bcp47: 'gu-IN', label: 'Gujarati' },
  { re: /[\u0B00-\u0B7F]/g, bcp47: 'or-IN', label: 'Odia' },
  { re: /[\u0B80-\u0BFF]/g, bcp47: 'ta-IN', label: 'Tamil' },
  { re: /[\u0C00-\u0C7F]/g, bcp47: 'te-IN', label: 'Telugu' },
  { re: /[\u0C80-\u0CFF]/g, bcp47: 'kn-IN', label: 'Kannada' },
  { re: /[\u0D00-\u0D7F]/g, bcp47: 'ml-IN', label: 'Malayalam' },
  { re: /[\u3040-\u30FF]/g, bcp47: 'ja-JP', label: 'Japanese' },
  { re: /[\uAC00-\uD7AF]/g, bcp47: 'ko-KR', label: 'Korean' },
  { re: /[\u4E00-\u9FFF]/g, bcp47: 'zh-CN', label: 'Chinese' },
  { re: /[\u0E00-\u0E7F]/g, bcp47: 'th-TH', label: 'Thai' },
  { re: /[\u0400-\u04FF]/g, bcp47: 'ru-RU', label: 'Russian' },
  { re: /[\u0370-\u03FF]/g, bcp47: 'el-GR', label: 'Greek' },
  { re: /[\u0590-\u05FF]/g, bcp47: 'he-IL', label: 'Hebrew' },
];

// Clearly distinguish Urdu vs Arabic letters (Urdu-specific letters: ٹ ڈ ڑ ے ں ہ ۃ پ چ ژ گ ک ی)
const URDU_SPECIFIC_RE = /[\u0679\u0688\u0691\u06D2\u06BA\u06C1\u06C3\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06BE]/;

/**
 * Detects the dominant language/script of a response so TTS speaks it natively
 * without translating. Flags scripts unsupported by the TTS model instead of
 * generating garbled audio.
 */
export function detectSpeechLanguage(
  rawText: string,
  fallbackUiLanguage: 'en' | 'hi' = 'en'
): DetectedSpeechLanguage {
  const text = rawText.trim();
  if (!text) {
    return {
      bcp47: fallbackUiLanguage === 'hi' ? 'hi-IN' : 'en-US',
      label: fallbackUiLanguage === 'hi' ? 'Hindi' : 'English',
      isHinglish: false,
      supported: true,
    };
  }

  const latinMatches = text.match(/[A-Za-z]/g) ?? [];
  const latinCount = latinMatches.length;

  let bestRule: { bcp47: string; label: string; count: number } | null = null;
  let totalKnownScriptChars = 0;

  for (const rule of SCRIPT_RULES) {
    const matches = text.match(rule.re) ?? [];
    if (matches.length > 0) {
      totalKnownScriptChars += matches.length;
      if (!bestRule || matches.length > bestRule.count) {
        bestRule = { bcp47: rule.bcp47, label: rule.label, count: matches.length };
      }
    }
  }

  // Distinguish Arabic vs Urdu cleanly when Perso-Arabic script is present
  if (bestRule && bestRule.bcp47 === 'ur-PK' && !URDU_SPECIFIC_RE.test(text)) {
    // Check common Urdu greetings even without Urdu-only characters
    const isUrduPhrase = /(السلام علیکم|سلام|کیسے|خدا|شکریہ|میں|آپ|ہے|ہوں|ہیں)/.test(text);
    if (!isUrduPhrase) {
      bestRule = { bcp47: 'ar-EG', label: 'Arabic', count: bestRule.count };
    }
  }

  // Detect mixed Devanagari + Latin (Hinglish)
  if (bestRule && bestRule.bcp47 === 'hi-IN' && latinCount >= 2) {
    return {
      bcp47: 'hi-IN',
      label: 'Hinglish (Hindi + English)',
      isHinglish: true,
      supported: true,
    };
  }

  if (bestRule && bestRule.count >= 1) {
    return {
      bcp47: bestRule.bcp47,
      label: bestRule.label,
      isHinglish: false,
      supported: true,
    };
  }

  // Check for unsupported non-Latin Unicode scripts (e.g., ancient/rare scripts)
  const allLetters = text.match(/\p{L}/gu) ?? [];
  if (allLetters.length > 0 && latinCount === 0 && totalKnownScriptChars === 0) {
    return {
      bcp47: 'und',
      label: 'Unsupported script',
      isHinglish: false,
      supported: false,
      unsupportedReason:
        'This text uses a script or language that is not currently supported by the selected Gemini TTS voice.',
    };
  }

  // Check for Romanized Hinglish when text is purely Latin letters
  if (latinCount > 0) {
    const words = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
    let hintCount = 0;
    for (const w of words) {
      if (HINGLISH_HINT_WORDS.has(w)) hintCount += 1;
    }
    if (hintCount >= 2 || (words.length <= 6 && hintCount >= 1)) {
      return {
        bcp47: 'hi-IN',
        label: 'Hinglish',
        isHinglish: true,
        supported: true,
      };
    }
  }

  // Default English (preserving exact punctuation and rhythm)
  return {
    bcp47: 'en-US',
    label: 'English',
    isHinglish: false,
    supported: true,
  };
}

/**
 * Strips markdown formatting while preserving punctuation, sentence rhythm,
 * and natural pause boundaries (., ?, !, ।, ،).
 */
export function sanitizeTextForSpeech(raw: string, maxChars = 3500): string {
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'link')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/^[\s>*+-]+\s+/gm, '')
    .replace(/\|/g, ', ')
    .replace(/[ \t]+/g, ' ')
    .replace(/([.!?।؟])\s*\n+/g, '$1 ')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ', ')
    .replace(/\s+([,.;!?।،؟])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .trim();

  return cleaned.slice(0, maxChars);
}

/**
 * Builds the `speech_metadata.style` directive for Gemini TTS while explicitly
 * preserving the original language and prohibiting translation.
 */
export function buildSpeechStyle(
  voice: GeminiVoiceOption,
  langInfo: DetectedSpeechLanguage,
  speed = 1.0
): string {
  const paceHint =
    speed >= 1.2
      ? 'slightly brisk but crisp pace'
      : speed <= 0.85
      ? 'calm, unhurried pace'
      : 'natural conversational pace';

  const langHint = langInfo.isHinglish
    ? 'Speak naturally in bilingual Hinglish, pronouncing Hindi words with authentic Hindi phonetics and English words with clear English phonetics. Do not translate.'
    : `Speak strictly in ${langInfo.label} with native pronunciation, natural pauses at punctuation, and do not translate.`;

  return `${voice.stylePrompt}. ${paceHint}. ${langHint}`;
}

/**
 * Maps a detected BCP-47 language tag to the best matching browser voice
 * for the clearly-labeled speechSynthesis fallback.
 */
export function findBestBrowserVoice(
  voices: SpeechSynthesisVoice[],
  bcp47: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const target = bcp47.toLowerCase();
  const prefix = target.split('-')[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === target) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix + '-')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ??
    voices.find((v) => v.default) ??
    voices[0] ??
    null
  );
}
