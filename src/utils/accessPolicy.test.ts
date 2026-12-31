import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ACCESS_POLICY,
  DEFAULT_ADMIN_EMAIL,
  isAdminEmail,
  isStudentToolLoginRequired,
  isValidTimeZone,
  parseAdminAllowlist,
  validateAccessPolicyPatch,
} from './accessPolicy.ts';
import {
  consumeImageQuota,
  formatQuotaLabel,
  getLimitReachedMessage,
  getQuotaDateKey,
  getUnlimitedQuotaStatus,
  getUsageStatus,
  mergeUsageRecords,
} from './usageLimiter.ts';

describe('accessPolicy', () => {
  it('gates the 7 student tools when enabled while leaving handwritten notes reminder-only', () => {
    const policy = { studentToolsRequireLogin: true };
    assert.equal(isStudentToolLoginRequired('question-paper', policy), true);
    assert.equal(isStudentToolLoginRequired('flashcards', policy), true);
    assert.equal(isStudentToolLoginRequired('mindmap', policy), true);
    assert.equal(isStudentToolLoginRequired('sticky-notes', policy), true);
    assert.equal(isStudentToolLoginRequired('short-notes', policy), true);
    assert.equal(isStudentToolLoginRequired('study-planner', policy), true);
    assert.equal(isStudentToolLoginRequired('quiz', policy), true);
    assert.equal(isStudentToolLoginRequired('handwritten', policy), false);
  });

  it('unlocks all student tools when admin disables login requirement', () => {
    const policy = { studentToolsRequireLogin: false };
    assert.equal(isStudentToolLoginRequired('flashcards', policy), false);
    assert.equal(isStudentToolLoginRequired('quiz', policy), false);
  });

  it('matches admin emails case-insensitively and falls back to initial owner email', () => {
    assert.deepEqual(parseAdminAllowlist(''), [DEFAULT_ADMIN_EMAIL]);
    assert.equal(isAdminEmail('AnandKumarMaurya0609011@GMAIL.COM', undefined), true);
    assert.equal(isAdminEmail('student@example.com', undefined), false);
    assert.equal(isAdminEmail('ops@example.com', 'admin@a.com, OPS@example.com'), true);
    assert.equal(isAdminEmail(DEFAULT_ADMIN_EMAIL, 'admin@a.com'), false);
  });

  it('validates IANA timezones accurately', () => {
    assert.equal(isValidTimeZone('Asia/Kolkata'), true);
    assert.equal(isValidTimeZone('UTC'), true);
    assert.equal(isValidTimeZone('Not/A_Zone'), false);
    assert.equal(isValidTimeZone(''), false);
  });

  it('validates policy patches strictly and rejects invalid bounds', () => {
    const ok = validateAccessPolicyPatch(
      {
        imageDailyLimit: 5,
        resetTimeZone: 'UTC',
        studentToolsRequireLogin: true,
        handwrittenNotesReminderText: '  Custom reminder message.  ',
      },
      DEFAULT_ACCESS_POLICY,
      'admin@test'
    );
    assert.equal(ok.ok, true);
    assert.equal(ok.policy?.imageDailyLimit, 5);
    assert.equal(ok.policy?.resetTimeZone, 'UTC');
    assert.equal(ok.policy?.handwrittenNotesReminderText, 'Custom reminder message.');
    assert.equal(ok.policy?.updatedBy, 'admin@test');

    assert.equal(
      validateAccessPolicyPatch({ imageDailyLimit: 0 }, DEFAULT_ACCESS_POLICY, 'a').ok,
      false
    );
    assert.equal(
      validateAccessPolicyPatch({ imageDailyLimit: 2.5 }, DEFAULT_ACCESS_POLICY, 'a').ok,
      false
    );
    assert.equal(
      validateAccessPolicyPatch({ imageDailyLimit: 999 }, DEFAULT_ACCESS_POLICY, 'a').ok,
      false
    );
    assert.equal(
      validateAccessPolicyPatch({ resetTimeZone: 'Mars/Olympus' }, DEFAULT_ACCESS_POLICY, 'a').ok,
      false
    );
    assert.equal(
      validateAccessPolicyPatch({ studentToolsRequireLogin: 'yes' }, DEFAULT_ACCESS_POLICY, 'a').ok,
      false
    );
    assert.equal(
      validateAccessPolicyPatch(
        { handwrittenNotesReminderText: 'x'.repeat(401) },
        DEFAULT_ACCESS_POLICY,
        'a'
      ).ok,
      false
    );
  });
});

describe('usageLimiter anti-bypass and dynamic limits', () => {
  it('merges account and device records by max count for the same day', () => {
    const now = new Date('2026-12-25T10:00:00Z');
    const dateKey = getQuotaDateKey(now, 'Asia/Kolkata');

    // User used 3/3 while logged in, then logs out (device record has 1 or none)
    const merged = mergeUsageRecords(
      [
        { dateKey, used: 3, updatedAt: 200 },
        { dateKey, used: 1, updatedAt: 100 },
      ],
      dateKey
    );
    assert.equal(merged?.used, 3);

    // Yesterday's record is ignored on today's dateKey
    const reset = mergeUsageRecords(
      [{ dateKey: '2020-01-01', used: 3, updatedAt: 100 }],
      dateKey
    );
    assert.equal(reset, null);
  });

  it('formats dynamic limit-reached and unlimited messages', () => {
    const now = new Date('2026-12-25T10:00:00Z');
    const consumed = consumeImageQuota(
      { dateKey: getQuotaDateKey(now, 'UTC'), used: 4, updatedAt: now.getTime() },
      now,
      'UTC',
      5
    );
    assert.equal(consumed.allowed, true);
    assert.equal(consumed.status.remaining, 0);
    assert.equal(consumed.status.message, getLimitReachedMessage(5, 'UTC'));

    const blocked = getUsageStatus(consumed.nextRecord, now, 'UTC', 5);
    assert.equal(blocked.remaining, 0);
    assert.match(blocked.message ?? '', /5 image generations/);

    const unlimited = getUnlimitedQuotaStatus(now, 'UTC');
    assert.equal(unlimited.unlimited, true);
    assert.equal(formatQuotaLabel(unlimited.remaining, unlimited.limit, true), 'No daily image cap');
    assert.equal(formatQuotaLabel(2, 5, false), '2/5 Images Remaining');
  });
});
