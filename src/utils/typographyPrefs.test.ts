import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TYPOGRAPHY_MODE,
  getTypographyStorageKey,
  isNearScrollBottom,
  isValidTypographyMode,
  normalizeTypographyMode,
} from './typographyPrefs.ts';
import { getThinkingLabel, getUiStrings, TYPOGRAPHY_MODES } from './i18n.ts';

test('validates typography modes strictly', () => {
  assert.equal(isValidTypographyMode('student'), true);
  assert.equal(isValidTypographyMode('bold'), true);
  assert.equal(isValidTypographyMode('normal'), true);
  assert.equal(isValidTypographyMode('italic'), false);
  assert.equal(isValidTypographyMode(null), false);
  assert.equal(isValidTypographyMode(undefined), false);
});

test('normalizes unknown typography mode values to default', () => {
  assert.equal(normalizeTypographyMode('bold'), 'bold');
  assert.equal(normalizeTypographyMode('normal'), 'normal');
  assert.equal(normalizeTypographyMode('invalid'), DEFAULT_TYPOGRAPHY_MODE);
  assert.equal(normalizeTypographyMode(42), DEFAULT_TYPOGRAPHY_MODE);
});

test('scopes typography storage keys per user id and falls back to guest', () => {
  assert.equal(getTypographyStorageKey('abc-123'), 'your_ai_typography_abc-123');
  assert.equal(getTypographyStorageKey(null), 'your_ai_typography_guest');
  assert.equal(getTypographyStorageKey('   '), 'your_ai_typography_guest');
});

test('isNearScrollBottom tracks whether user is following bottom', () => {
  assert.equal(isNearScrollBottom(1000, 600, 400, 140), true);
  assert.equal(isNearScrollBottom(1000, 500, 400, 140), true);
  assert.equal(isNearScrollBottom(1000, 300, 400, 140), false);
});

test('defines all three typography modes and truthful thinking labels without web search claims', () => {
  assert.deepEqual(
    TYPOGRAPHY_MODES.map((m) => m.id),
    ['student', 'bold', 'normal']
  );

  const phases = ['understanding', 'thinking', 'analyzing', 'preparing', 'writing'] as const;
  for (const phase of phases) {
    const en = getThinkingLabel(phase, 'en');
    const hi = getThinkingLabel(phase, 'hi');
    assert.ok(en.length > 0);
    assert.ok(hi.length > 0);
    assert.equal(/search|brows|internet|web/i.test(en), false);
  }
});

test('ui strings use Your AI branding and omit free-trial promotional labels', () => {
  const en = getUiStrings('en');
  const hi = getUiStrings('hi');
  assert.equal(en.brandTitle, 'Your AI');
  assert.equal(hi.brandTitle, 'Your AI');
  assert.match(en.developedBy, /Anand Kumar Maurya/);
  assert.equal(/free trial|free tier/i.test(en.disclaimer), false);
  assert.equal(/free trial|free tier/i.test(hi.disclaimer), false);
});
