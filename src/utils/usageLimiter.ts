import type { ImageQuotaStatus } from '../types.ts';

export const MAX_DAILY_IMAGES = 3;
export const MAX_DAILY_HANDWRITTEN_REQUESTS = 10;
export const MAX_DAILY_TOOLKIT_REQUESTS = 10;
export const QUOTA_TIME_ZONE = 'Asia/Kolkata';

export function resolveSafeTimeZone(candidate: unknown, fallback: string = QUOTA_TIME_ZONE): string {
  if (typeof candidate !== 'string' || !candidate.trim() || candidate.length > 64) return fallback;
  const tz = candidate.trim();
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return fallback;
  }
}

export function getLimitReachedMessage(
  limit: number = MAX_DAILY_IMAGES,
  timeZone: string = QUOTA_TIME_ZONE,
  unit: 'request' | 'image' = 'image'
): string {
  if (unit === 'request') {
    return `You have reached today's limit of ${limit} handwritten notes ${limit === 1 ? 'request' : 'requests'}. Your limit resets tomorrow (${timeZone}).`;
  }
  return `You have reached today's limit of ${limit} image ${limit === 1 ? 'generation' : 'generations'}. Your limit resets tomorrow (${timeZone}).`;
}

export const LIMIT_REACHED_MESSAGE = getLimitReachedMessage(MAX_DAILY_IMAGES, QUOTA_TIME_ZONE, 'image');

export interface StoredUsageRecord {
  dateKey: string;
  used: number;
  updatedAt: number;
}

/**
 * Computes a deterministic YYYY-MM-DD key in a consistent timezone (default: Asia/Kolkata)
 * so daily limits reset cleanly once per calendar day regardless of server locale.
 */
export function getQuotaDateKey(
  date: Date = new Date(),
  timeZone: string = QUOTA_TIME_ZONE
): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Returns an ISO timestamp string for the start of the next calendar day in the quota timezone.
 */
export function getNextResetIso(
  date: Date = new Date(),
  timeZone: string = QUOTA_TIME_ZONE
): string {
  const currentKey = getQuotaDateKey(date, timeZone);
  const baseMs = date.getTime();
  for (let i = 1; i <= 54; i++) {
    const candidate = new Date(baseMs + i * 30 * 60 * 1000);
    if (getQuotaDateKey(candidate, timeZone) !== currentKey) {
      let low = baseMs + (i - 1) * 30 * 60 * 1000;
      let high = candidate.getTime();
      while (high - low > 60_000) {
        const mid = Math.floor((low + high) / 2);
        if (getQuotaDateKey(new Date(mid), timeZone) === currentKey) {
          low = mid;
        } else {
          high = mid;
        }
      }
      const rounded = new Date(high);
      rounded.setUTCSeconds(0, 0);
      return rounded.toISOString();
    }
  }
  return new Date(baseMs + 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Combines account-key and device-key usage records for the active date so neither
 * refreshing nor logging out/in can reset a consumed daily limit.
 */
export function mergeUsageRecords(
  records: (StoredUsageRecord | null | undefined)[],
  dateKey: string
): StoredUsageRecord | null {
  let maxUsed = -1;
  let latestUpdated = 0;
  for (const rec of records) {
    if (!rec || rec.dateKey !== dateKey) continue;
    if (rec.used > maxUsed) {
      maxUsed = rec.used;
    }
    if (rec.updatedAt > latestUpdated) {
      latestUpdated = rec.updatedAt;
    }
  }
  if (maxUsed < 0) return null;
  return { dateKey, used: maxUsed, updatedAt: latestUpdated };
}

export function getUnlimitedQuotaStatus(
  date: Date = new Date(),
  timeZone: string = QUOTA_TIME_ZONE,
  unit: 'request' | 'image' = 'image'
): ImageQuotaStatus {
  const dateKey = getQuotaDateKey(date, timeZone);
  return {
    used: 0,
    limit: 0,
    remaining: 9999,
    dateKey,
    timeZone,
    resetsAt: getNextResetIso(date, timeZone),
    unlimited: true,
    unit,
  };
}

export function getUsageStatus(
  record: StoredUsageRecord | null | undefined,
  date: Date = new Date(),
  timeZone: string = QUOTA_TIME_ZONE,
  limit: number = MAX_DAILY_IMAGES,
  unit: 'request' | 'image' = 'image'
): ImageQuotaStatus {
  const dateKey = getQuotaDateKey(date, timeZone);
  const used = record && record.dateKey === dateKey ? Math.max(0, Math.min(limit, record.used)) : 0;
  const remaining = Math.max(0, limit - used);
  return {
    used,
    limit,
    remaining,
    dateKey,
    timeZone,
    resetsAt: getNextResetIso(date, timeZone),
    unlimited: false,
    unit,
    message: remaining === 0 ? getLimitReachedMessage(limit, timeZone, unit) : undefined,
  };
}

export function consumeImageQuota(
  record: StoredUsageRecord | null | undefined,
  date: Date = new Date(),
  timeZone: string = QUOTA_TIME_ZONE,
  limit: number = MAX_DAILY_IMAGES,
  unit: 'request' | 'image' = 'image'
): { allowed: boolean; nextRecord: StoredUsageRecord; status: ImageQuotaStatus } {
  const current = getUsageStatus(record, date, timeZone, limit, unit);
  const limitMsg = getLimitReachedMessage(limit, timeZone, unit);
  if (current.remaining <= 0) {
    return {
      allowed: false,
      nextRecord: {
        dateKey: current.dateKey,
        used: limit,
        updatedAt: date.getTime(),
      },
      status: {
        ...current,
        message: limitMsg,
      },
    };
  }

  const nextUsed = current.used + 1;
  const nextRecord: StoredUsageRecord = {
    dateKey: current.dateKey,
    used: nextUsed,
    updatedAt: date.getTime(),
  };
  const nextRemaining = Math.max(0, limit - nextUsed);

  return {
    allowed: true,
    nextRecord,
    status: {
      used: nextUsed,
      limit,
      remaining: nextRemaining,
      dateKey: current.dateKey,
      timeZone,
      resetsAt: current.resetsAt,
      unlimited: false,
      unit,
      message: nextRemaining === 0 ? limitMsg : undefined,
    },
  };
}

export function formatQuotaLabel(
  remaining: number,
  limit: number = MAX_DAILY_IMAGES,
  unlimited: boolean = false,
  unit: 'request' | 'image' = 'image'
): string {
  if (unlimited || limit <= 0) {
    return unit === 'request' ? 'No daily limit' : 'No daily image cap';
  }
  const safeRemaining = Math.max(0, Math.min(limit, remaining));
  if (unit === 'request') {
    return `${safeRemaining}/${limit} Requests Today`;
  }
  return `${safeRemaining}/${limit} Images Remaining`;
}
