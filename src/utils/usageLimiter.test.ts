import assert from 'node:assert/strict';
import test from 'node:test';
import {
  consumeImageQuota,
  formatQuotaLabel,
  getQuotaDateKey,
  getUsageStatus,
  LIMIT_REACHED_MESSAGE,
  MAX_DAILY_IMAGES,
} from './usageLimiter.ts';

test('usageLimiter starts at 3/3 remaining and decrements strictly to 0/3', () => {
  const day = new Date('2026-12-25T10:00:00.000Z');
  const initial = getUsageStatus(undefined, day);
  assert.equal(initial.used, 0);
  assert.equal(initial.remaining, MAX_DAILY_IMAGES);
  assert.equal(formatQuotaLabel(initial.remaining), '3/3 Images Remaining');

  const first = consumeImageQuota(undefined, day);
  assert.equal(first.allowed, true);
  assert.equal(first.status.used, 1);
  assert.equal(first.status.remaining, 2);

  const second = consumeImageQuota(first.nextRecord, day);
  assert.equal(second.allowed, true);
  assert.equal(second.status.used, 2);
  assert.equal(second.status.remaining, 1);

  const third = consumeImageQuota(second.nextRecord, day);
  assert.equal(third.allowed, true);
  assert.equal(third.status.used, 3);
  assert.equal(third.status.remaining, 0);
  assert.equal(third.status.message, LIMIT_REACHED_MESSAGE);

  const fourth = consumeImageQuota(third.nextRecord, day);
  assert.equal(fourth.allowed, false);
  assert.equal(fourth.status.used, 3);
  assert.equal(fourth.status.remaining, 0);
  assert.equal(
    fourth.status.message,
    "You have reached today's limit of 3 image generations. Your limit resets tomorrow (Asia/Kolkata)."
  );
});

test('usageLimiter resets automatically when the date rolls over in Asia/Kolkata', () => {
  // 2026-12-25T18:20:00Z is 2026-12-25 23:50 IST
  const beforeMidnightIst = new Date('2026-12-25T18:20:00.000Z');
  // 2026-12-25T18:40:00Z is 2026-12-26 00:10 IST
  const afterMidnightIst = new Date('2026-12-25T18:40:00.000Z');

  assert.equal(getQuotaDateKey(beforeMidnightIst, 'Asia/Kolkata'), '2026-12-25');
  assert.equal(getQuotaDateKey(afterMidnightIst, 'Asia/Kolkata'), '2026-12-26');

  const exhausted = {
    dateKey: getQuotaDateKey(beforeMidnightIst, 'Asia/Kolkata'),
    used: 3,
    updatedAt: beforeMidnightIst.getTime(),
  };

  assert.equal(getUsageStatus(exhausted, beforeMidnightIst).remaining, 0);
  const nextDayStatus = getUsageStatus(exhausted, afterMidnightIst);
  assert.equal(nextDayStatus.used, 0);
  assert.equal(nextDayStatus.remaining, 3);
  assert.equal(nextDayStatus.message, undefined);

  const nextDayGen = consumeImageQuota(exhausted, afterMidnightIst);
  assert.equal(nextDayGen.allowed, true);
  assert.equal(nextDayGen.status.remaining, 2);
});
