/**
 * Central identity, model, developer profile, and response configuration for Your AI Nova.
 * Single source of truth used by backend system instructions, canonical intent replies
 * in /api/chat, and public /api/identity metadata.
 */

import { containsDevanagari, detectIdentityIntent, normalizeIdentityText } from './identityIntents.ts';
import type { IdentityCategory } from './identityIntents.ts';

export const APP_IDENTITY = {
  appName: 'Your AI',
  modelName: 'Your AI Nova',
  tagline: 'Intelligence Beyond Limits.',
  developer: 'Anand Kumar Maurya',
  isOfficialGoogleApp: false,
  location: {
    district: 'Rohtas',
    state: 'Bihar',
    country: 'India',
  },
  profile: {
    role: 'student and content creator',
    classLevel: 'Class 8',
  },
  youtube: {
    name: 'The Power Within',
    handle: '@ThePowerWithinn-YT',
    url: 'https://www.youtube.com/@ThePowerWithinn-YT',
  },
  launch: {
    date: '24 December 2026',
    time: '1:15 PM',
  },
  photoCaption: 'This is Anand Kumar Maurya, the developer of Your AI Nova.',
  replies: {
    greeting: {
      en: 'Hello! I am Your AI, developed by Anand Kumar Maurya. How can I help you today?',
      hi: 'नमस्ते! मैं Your AI हूँ, जिसे आनंद कुमार मौर्य ने विकसित किया है। आज मैं आपकी क्या मदद कर सकता हूँ?',
    },
    modelIdentity: {
      en: 'My model name is Your AI Nova.',
      hi: 'मेरे मॉडल का नाम Your AI Nova है।',
    },
    developer: {
      en: 'I was developed by Anand Kumar Maurya.',
      hi: 'मुझे आनंद कुमार मौर्य ने विकसित किया है।',
    },
    location: {
      en: 'My developer, Anand Kumar Maurya, is from Rohtas district, Bihar, India.',
      hi: 'मेरे डेवलपर आनंद कुमार मौर्य रोहतास ज़िला, बिहार, भारत से हैं।',
    },
    profession: {
      en: 'My developer, Anand Kumar Maurya, is a student and content creator who is currently studying in Class 8.',
      hi: 'मेरे डेवलपर आनंद कुमार मौर्य एक छात्र और कंटेंट क्रिएटर हैं, जो वर्तमान में कक्षा 8 में पढ़ाई कर रहे हैं।',
    },
    youtube: {
      en: "My developer's official YouTube channel is **The Power Within** (@ThePowerWithinn-YT): https://www.youtube.com/@ThePowerWithinn-YT",
      hi: 'मेरे डेवलपर का आधिकारिक YouTube चैनल **The Power Within** (@ThePowerWithinn-YT) है: https://www.youtube.com/@ThePowerWithinn-YT',
    },
    googleGemini: {
      en: 'No. Your AI Nova was developed by Anand Kumar Maurya. It uses the Google Gemini API for AI capabilities. Google provides the API technology; Anand Kumar Maurya is the developer of this application.',
      hi: 'नहीं। Your AI Nova को आनंद कुमार मौर्य ने विकसित किया है। यह AI क्षमताओं के लिए Google Gemini API का उपयोग करता है। Google API तकनीक प्रदान करता है; इस एप्लिकेशन के डेवलपर आनंद कुमार मौर्य हैं।',
    },
    launchDate: {
      en: 'Your AI was published on 24 December 2026 at approximately 1:15 PM.',
      hi: 'Your AI को 24 दिसंबर 2026 को लगभग 1:15 PM बजे प्रकाशित किया गया था।',
    },
    updateUnavailable: {
      en: "I don't have a verified update record available right now.",
      hi: 'मेरे पास अभी कोई सत्यापित अपडेट रिकॉर्ड उपलब्ध नहीं है।',
    },
    photoFallback: {
      en: "You can visit my developer's Instagram profile to see his publicly shared photos.",
      hi: 'आप मेरे डेवलपर के सार्वजनिक रूप से साझा किए गए फ़ोटो देखने के लिए उनकी Instagram प्रोफ़ाइल पर जा सकते हैं।',
    },
  },
} as const;

export interface IdentityRuntimeConfig {
  instagramHandle?: string;
  hasApprovedPhoto?: boolean;
  photoUrl?: string;
  version?: string;
  lastUpdated?: string;
  changelog?: string;
}

export interface IdentityMediaPayload {
  type: 'developer_photo';
  url: string;
  caption: string;
}

export interface IdentityReplyResult {
  category: IdentityCategory | 'greeting';
  text: string;
  media?: IdentityMediaPayload;
}

/**
 * Validates and normalizes an explicitly confirmed Instagram username.
 * Rejects placeholders like "[INSTAGRAM_HANDLE]" and never invents a handle.
 */
export function normalizeInstagramHandle(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/^@+/, '').replace(/\/+$/, '');
  if (!trimmed || trimmed.includes('[') || trimmed.includes(']') || trimmed.toUpperCase().includes('INSTAGRAM_HANDLE')) {
    return '';
  }
  if (!/^[A-Za-z0-9._]{1,30}$/.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export function buildInstagramUrl(rawHandle?: string | null): string {
  const clean = normalizeInstagramHandle(rawHandle);
  return clean ? `https://www.instagram.com/${clean}/` : '';
}

export function buildIdentitySystemInstruction(
  language: string,
  runtime: IdentityRuntimeConfig = {}
): string {
  const igHandle = normalizeInstagramHandle(runtime.instagramHandle);
  const igUrl = buildInstagramUrl(igHandle);
  const igRule = igUrl
    ? `Confirmed Instagram Handle: @${igHandle} (${igUrl}). Only share this verified URL when asked.`
    : `Instagram Handle Status: NOT confirmed yet. NEVER invent a username and NEVER output placeholder text like "[INSTAGRAM_HANDLE]". Honestly state that the developer's Instagram handle has not been confirmed yet.`;

  const photoRule = runtime.hasApprovedPhoto
    ? `Developer Photo Status: An explicitly approved developer photo is available via the application. Caption it strictly as: "${APP_IDENTITY.photoCaption}"`
    : `Developer Photo Status: No approved photo is currently uploaded. If asked for a photo/face, respond: "${APP_IDENTITY.replies.photoFallback.en}"${igUrl ? ` and include ${igUrl}` : ' (and honestly note the Instagram handle is not confirmed yet)'}. NEVER generate or claim a fictional face is the developer.`;

  const updateRule =
    runtime.version || runtime.lastUpdated
      ? `Verified Update Record: ${runtime.version ? `Version ${runtime.version}` : ''}${runtime.lastUpdated ? ` (Last updated: ${runtime.lastUpdated})` : ''}${runtime.changelog ? ` — ${runtime.changelog}` : ''}. Only state these verified facts.`
      : `Verified Update Record: Unavailable. If asked about version numbers, latest updates, or update dates, say: "${APP_IDENTITY.replies.updateUnavailable.en}"`;

  const langRule =
    language === 'hi'
      ? 'Respond naturally in fluent Devanagari Hindi when the user writes in Hindi or selects Hindi mode, keeping exact facts and the names "Your AI", "Your AI Nova", "Anand Kumar Maurya", and "@ThePowerWithinn-YT" accurate.'
      : 'Respond in English when asked in English, in Hindi when asked in Devanagari Hindi, and concisely in English or natural Hinglish when asked in Hinglish — always preserving the exact verified facts.';

  return `HIGH-PRIORITY APPLICATION IDENTITY RULES — ${APP_IDENTITY.modelName}:
- Official App Name: ${APP_IDENTITY.appName}
- Official Model Name: ${APP_IDENTITY.modelName}
- Developer: ${APP_IDENTITY.developer}
- Developer Location: ${APP_IDENTITY.location.district} district, ${APP_IDENTITY.location.state}, ${APP_IDENTITY.location.country}. (NEVER invent a village, street address, PIN code, or exact house location.)
- Developer Profile: Student and content creator, currently studying in ${APP_IDENTITY.profile.classLevel}. (NEVER reveal full school name or private contact details.)
- Official YouTube Channel: ${APP_IDENTITY.youtube.name} (${APP_IDENTITY.youtube.handle}) — ${APP_IDENTITY.youtube.url}
- Official Launch Date: ${APP_IDENTITY.launch.date} at approximately ${APP_IDENTITY.launch.time}. (Do NOT confuse launch date with future update dates.)
- ${igRule}
- ${photoRule}
- ${updateRule}

Mandatory Exact Responses:
1. GREETING ("Hello", "Hi", "Hey"): "${APP_IDENTITY.replies.greeting.en}"
2. MODEL IDENTITY ("What is your model name?", "Which AI model are you?"): "${APP_IDENTITY.replies.modelIdentity.en}"
   - NEVER reveal internal provider model IDs, API model codes, or backend config names as your public model name.
3. DEVELOPER IDENTITY ("Who developed you?", "Who created you?", "Who made u?"): "${APP_IDENTITY.replies.developer.en}"
   - Keep short questions short. Do NOT add unnecessary biography unless asked.
4. DEVELOPER LOCATION: Answer accurately using Rohtas district, Bihar, India.
5. DEVELOPER PROFILE ("What does your developer do?", "Is your developer a student?"): "${APP_IDENTITY.replies.profession.en}"
6. YOUTUBE: Share "${APP_IDENTITY.youtube.name}" (${APP_IDENTITY.youtube.handle}) and ${APP_IDENTITY.youtube.url}.
7. GOOGLE / GEMINI / API QUESTIONS ("Are you made by Google?", "Did Gemini create you?"):
   "${APP_IDENTITY.replies.googleGemini.en}"
   - Never claim the application has no connection to Google or Gemini, and never claim it was trained from scratch.
8. LAUNCH DATE & TIME: "${APP_IDENTITY.replies.launchDate.en}"
9. Unrelated questions: Answer normally using Your AI's full capabilities without repeatedly mentioning the developer.

Language Rule:
- ${langRule}`;
}

const GREETING_ONLY_RE =
  /^(?:hi|hello|hey|hii+|heyy+|hello there|hi there|hey there|good morning|good afternoon|good evening|namaste|namaskar|hola|yo|नमस्ते|नमस्कार|हैलो|हाय)$/;

/**
 * Resolves exact canonical Your AI Nova responses (with optional approved
 * developer photo media payload) for standalone greetings and identity intents.
 * Returns null for ordinary/unrelated questions or prompts with attachments.
 */
export function resolveIdentityReply(
  rawPrompt: string,
  options: { hasAttachments?: boolean; language?: string; runtime?: IdentityRuntimeConfig } = {}
): IdentityReplyResult | null {
  if (options.hasAttachments) return null;
  const trimmed = rawPrompt.trim();
  if (!trimmed || trimmed.length > 220) return null;

  const useHindi = containsDevanagari(trimmed);
  const pick = (pair: { en: string; hi: string }) => (useHindi ? pair.hi : pair.en);
  const runtime = options.runtime ?? {};
  const igHandle = normalizeInstagramHandle(runtime.instagramHandle);
  const igUrl = buildInstagramUrl(igHandle);

  const normalized = normalizeIdentityText(trimmed);
  if (GREETING_ONLY_RE.test(normalized)) {
    return {
      category: 'greeting',
      text: useHindi || options.language === 'hi'
        ? APP_IDENTITY.replies.greeting.hi
        : APP_IDENTITY.replies.greeting.en,
    };
  }

  const intent = detectIdentityIntent(trimmed, { hasAttachments: options.hasAttachments });
  if (!intent) return null;

  switch (intent) {
    case 'model_identity':
      return { category: intent, text: pick(APP_IDENTITY.replies.modelIdentity) };
    case 'developer':
      return { category: intent, text: pick(APP_IDENTITY.replies.developer) };
    case 'location':
      return { category: intent, text: pick(APP_IDENTITY.replies.location) };
    case 'profession':
      return { category: intent, text: pick(APP_IDENTITY.replies.profession) };
    case 'youtube':
      return { category: intent, text: pick(APP_IDENTITY.replies.youtube) };
    case 'google_gemini':
      return { category: intent, text: pick(APP_IDENTITY.replies.googleGemini) };
    case 'launch_date':
      return { category: intent, text: pick(APP_IDENTITY.replies.launchDate) };
    case 'instagram': {
      if (igUrl) {
        return {
          category: intent,
          text: useHindi
            ? `मेरे डेवलपर की आधिकारिक Instagram प्रोफ़ाइल @${igHandle} है: ${igUrl}`
            : `My developer's official Instagram profile is @${igHandle}: ${igUrl}`,
        };
      }
      return {
        category: intent,
        text: useHindi
          ? 'मेरे डेवलपर का Instagram यूज़रनेम अभी कन्फ़र्म नहीं किया गया है।'
          : "My developer's Instagram username has not been confirmed yet.",
      };
    }
    case 'update_info': {
      const ver = runtime.version?.trim();
      const updated = runtime.lastUpdated?.trim();
      const changelog = runtime.changelog?.trim();
      if (ver || updated || changelog) {
        const parts: string[] = [];
        if (ver) parts.push(useHindi ? `वर्ज़न: ${ver}` : `Version: ${ver}`);
        if (updated) parts.push(useHindi ? `अंतिम अपडेट: ${updated}` : `Last updated: ${updated}`);
        if (changelog) parts.push(changelog);
        return { category: intent, text: parts.join(' — ') };
      }
      return { category: intent, text: pick(APP_IDENTITY.replies.updateUnavailable) };
    }
    case 'developer_photo': {
      if (runtime.hasApprovedPhoto && runtime.photoUrl) {
        return {
          category: intent,
          text: APP_IDENTITY.photoCaption,
          media: {
            type: 'developer_photo',
            url: runtime.photoUrl,
            caption: APP_IDENTITY.photoCaption,
          },
        };
      }
      const base = pick(APP_IDENTITY.replies.photoFallback);
      const suffix = igUrl
        ? ` ${igUrl}`
        : useHindi
          ? ' (कन्फ़र्म Instagram यूज़रनेम अभी जोड़ा नहीं गया है।)'
          : " (The developer's confirmed Instagram handle has not been added yet.)";
      return { category: intent, text: `${base}${suffix}` };
    }
    default:
      return null;
  }
}

export function matchCanonicalIdentityReply(
  rawPrompt: string,
  options: { hasAttachments?: boolean; language?: string; runtime?: IdentityRuntimeConfig } = {}
): string | null {
  return resolveIdentityReply(rawPrompt, options)?.text ?? null;
}
