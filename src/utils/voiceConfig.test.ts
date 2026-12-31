import assert from 'node:assert/strict';
import test from 'node:test';
import { SVG_STUDIO_ENABLED } from '../config/features.ts';
import {
  buildSpeechStyle,
  DEFAULT_VOICE_NAME,
  detectSpeechLanguage,
  GEMINI_TTS_MODEL,
  GEMINI_VOICES,
  getVoiceOption,
  isSupportedVoiceName,
  MULTILINGUAL_TEST_SAMPLES,
  normalizeVoiceName,
  sanitizeTextForSpeech,
} from './voiceConfig.ts';

test('SVG_STUDIO_ENABLED feature flag is temporarily false while keeping source intact', () => {
  assert.equal(SVG_STUDIO_ENABLED, false);
});

test('Gemini TTS voice catalog configures Achird as primary and includes all 5 prebuilt voices', () => {
  assert.equal(DEFAULT_VOICE_NAME, 'Achird');
  assert.equal(GEMINI_TTS_MODEL, 'gemini-3.8-flash-lite-tts');
  assert.deepEqual(
    GEMINI_VOICES.map((v) => `${v.name}:${v.styleTag}`),
    [
      'Achird:Friendly',
      'Algieba:Smooth',
      'Charon:Informative',
      'Kore:Firm',
      'Zephyr:Bright',
    ]
  );

  assert.equal(isSupportedVoiceName('Achird'), true);
  assert.equal(isSupportedVoiceName('Zephyr'), true);
  assert.equal(isSupportedVoiceName('V5edweUl22SRhFZeRyuH'), false);
  assert.equal(isSupportedVoiceName('Yourai069'), false);
  assert.equal(normalizeVoiceName('achird'), 'Achird');
  assert.equal(normalizeVoiceName('unknown-custom-id'), 'Achird');
  assert.equal(getVoiceOption('Charon').styleTag, 'Informative');
});

test('detectSpeechLanguage accurately classifies English, Hindi, Urdu, and Hinglish without translating', () => {
  const en = detectSpeechLanguage('Hello, welcome to Your AI Nova.');
  assert.equal(en.bcp47, 'en-US');
  assert.equal(en.label, 'English');
  assert.equal(en.isHinglish, false);
  assert.equal(en.supported, true);

  const hi = detectSpeechLanguage('नमस्ते! आपका स्वागत है।');
  assert.equal(hi.bcp47, 'hi-IN');
  assert.equal(hi.label, 'Hindi');
  assert.equal(hi.isHinglish, false);
  assert.equal(hi.supported, true);

  const ur = detectSpeechLanguage('السلام علیکم، آپ کیسے ہیں؟');
  assert.equal(ur.bcp47, 'ur-PK');
  assert.equal(ur.label, 'Urdu');
  assert.equal(ur.supported, true);

  const hinglish = detectSpeechLanguage('Hello! आज हम एक नया topic सीखेंगे।');
  assert.equal(hinglish.bcp47, 'hi-IN');
  assert.equal(hinglish.isHinglish, true);
  assert.equal(hinglish.supported, true);

  const romanHinglish = detectSpeechLanguage('Namaste, aaj hum naya chapter sikhenge.');
  assert.equal(romanHinglish.bcp47, 'hi-IN');
  assert.equal(romanHinglish.isHinglish, true);
  assert.equal(romanHinglish.supported, true);

  // Unsupported rare script should fail gracefully instead of garbling audio
  const unsupported = detectSpeechLanguage('𐐷𐐯𐑀𐐲𐑅');
  assert.equal(unsupported.supported, false);
  assert.ok(unsupported.unsupportedReason);
});

test('sanitizeTextForSpeech strips markdown while preserving punctuation and natural pauses', () => {
  const cleaned = sanitizeTextForSpeech(
    '## Welcome!\n**Your AI Nova** helps you learn. Visit [YouTube](https://youtube.com)!'
  );
  assert.equal(cleaned, 'Welcome! Your AI Nova helps you learn. Visit YouTube!');
  assert.doesNotMatch(cleaned, /\*\*|##|https:\/\//);

  const urdu = sanitizeTextForSpeech('السلام علیکم، آپ کیسے ہیں؟');
  assert.equal(urdu, 'السلام علیکم، آپ کیسے ہیں؟');
});

test('buildSpeechStyle preserves original language and forbids translation', () => {
  const achird = getVoiceOption('Achird');
  const hinglishLang = detectSpeechLanguage('Hello! आज हम एक नया topic सीखेंगे।');
  const style = buildSpeechStyle(achird, hinglishLang, 1.0);
  assert.match(style, /Friendly/i);
  assert.match(style, /Hinglish/i);
  assert.match(style, /Do not translate/i);

  assert.equal(MULTILINGUAL_TEST_SAMPLES.length, 4);
});
