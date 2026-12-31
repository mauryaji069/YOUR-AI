/**
 * Pure, zero-dependency resilience & scalability primitives shared by
 * server.ts and client utilities. Designed for bounded memory, zero
 * infinite loops, and safe error sanitization.
 */

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSec: number;
}

export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;
  private readonly buckets = new Map<string, number[]>();
  private droppedTotal = 0;

  constructor(options: { maxRequests: number; windowMs: number; maxKeys?: number }) {
    this.maxRequests = Math.max(1, Math.floor(options.maxRequests));
    this.windowMs = Math.max(100, Math.floor(options.windowMs));
    this.maxKeys = Math.max(100, Math.floor(options.maxKeys ?? 10_000));
  }

  public check(key: string, nowMs: number = Date.now()): RateLimitResult {
    const cutoff = nowMs - this.windowMs;
    const safeKey = key.slice(0, 128) || 'anon';

    let timestamps = this.buckets.get(safeKey);
    if (timestamps) {
      // Remove expired timestamps in-place from front (array is sorted ascending)
      let firstValid = 0;
      while (firstValid < timestamps.length && timestamps[firstValid] <= cutoff) {
        firstValid += 1;
      }
      if (firstValid > 0) {
        timestamps = timestamps.slice(firstValid);
      }
      // Refresh LRU insertion order
      this.buckets.delete(safeKey);
    } else {
      timestamps = [];
    }

    if (timestamps.length >= this.maxRequests) {
      this.droppedTotal += 1;
      const oldest = timestamps[0] ?? nowMs;
      const resetAtMs = oldest + this.windowMs;
      const retryAfterSec = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));
      this.buckets.set(safeKey, timestamps);
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        resetAtMs,
        retryAfterSec,
      };
    }

    timestamps.push(nowMs);
    this.buckets.set(safeKey, timestamps);

    // Bounded memory protection: evict oldest keys if above cap
    while (this.buckets.size > this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }

    const oldest = timestamps[0] ?? nowMs;
    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - timestamps.length),
      resetAtMs: oldest + this.windowMs,
      retryAfterSec: 0,
    };
  }

  public prune(nowMs: number = Date.now()): number {
    const cutoff = nowMs - this.windowMs;
    let removed = 0;
    for (const [key, timestamps] of this.buckets) {
      if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
        this.buckets.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  public getStats(): { activeKeys: number; droppedTotal: number } {
    return {
      activeKeys: this.buckets.size,
      droppedTotal: this.droppedTotal,
    };
  }
}

export type CircuitState = 'closed' | 'open' | 'half_open';

export interface CircuitSnapshot {
  state: CircuitState;
  consecutiveFailures: number;
  openedAtMs: number | null;
  retryAfterSec: number;
  totalTrips: number;
}

export class CircuitBreaker {
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private state: CircuitState = 'closed';
  private consecutiveFailures = 0;
  private openedAtMs: number | null = null;
  private halfOpenTrialInFlight = false;
  private totalTrips = 0;

  constructor(options: { failureThreshold?: number; resetTimeoutMs?: number } = {}) {
    this.failureThreshold = Math.max(1, Math.floor(options.failureThreshold ?? 5));
    this.resetTimeoutMs = Math.max(1_000, Math.floor(options.resetTimeoutMs ?? 30_000));
  }

  public canExecute(nowMs: number = Date.now()): boolean {
    if (this.state === 'closed') return true;
    if (this.state === 'open') {
      if (this.openedAtMs !== null && nowMs - this.openedAtMs >= this.resetTimeoutMs) {
        this.state = 'half_open';
        this.halfOpenTrialInFlight = true;
        return true;
      }
      return false;
    }
    // half_open: allow a single probe request at a time
    if (!this.halfOpenTrialInFlight) {
      this.halfOpenTrialInFlight = true;
      return true;
    }
    return false;
  }

  public recordSuccess(): void {
    this.state = 'closed';
    this.consecutiveFailures = 0;
    this.openedAtMs = null;
    this.halfOpenTrialInFlight = false;
  }

  public recordFailure(nowMs: number = Date.now()): void {
    this.halfOpenTrialInFlight = false;
    this.consecutiveFailures += 1;
    if (this.state === 'half_open' || this.consecutiveFailures >= this.failureThreshold) {
      if (this.state !== 'open') {
        this.totalTrips += 1;
      }
      this.state = 'open';
      this.openedAtMs = nowMs;
    }
  }

  public getSnapshot(nowMs: number = Date.now()): CircuitSnapshot {
    let retryAfterSec = 0;
    if (this.state === 'open' && this.openedAtMs !== null) {
      const remainingMs = Math.max(0, this.resetTimeoutMs - (nowMs - this.openedAtMs));
      retryAfterSec = Math.ceil(remainingMs / 1000);
    }
    return {
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      openedAtMs: this.openedAtMs,
      retryAfterSec,
      totalTrips: this.totalTrips,
    };
  }
}

interface CacheEntry<T> {
  value: T;
  expiresAtMs: number;
}

export class BoundedTtlCache<T> {
  private readonly maxSize: number;
  private readonly defaultTtlMs: number;
  private readonly store = new Map<string, CacheEntry<T>>();
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(options: { maxSize?: number; defaultTtlMs?: number } = {}) {
    this.maxSize = Math.max(10, Math.floor(options.maxSize ?? 500));
    this.defaultTtlMs = Math.max(1_000, Math.floor(options.defaultTtlMs ?? 60_000));
  }

  public get(key: string, nowMs: number = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (nowMs >= entry.expiresAtMs) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  public set(key: string, value: T, ttlMs?: number, nowMs: number = Date.now()): void {
    const effectiveTtl = ttlMs ?? this.defaultTtlMs;
    if (effectiveTtl <= 0) return;

    if (this.store.has(key)) {
      this.store.delete(key);
    }
    this.store.set(key, {
      value,
      expiresAtMs: nowMs + effectiveTtl,
    });

    while (this.store.size > this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
      this.evictions += 1;
    }
  }

  public delete(key: string): void {
    this.store.delete(key);
  }

  public clearPrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  public clear(): void {
    this.store.clear();
  }

  public prune(nowMs: number = Date.now()): number {
    let removed = 0;
    for (const [key, entry] of this.store) {
      if (nowMs >= entry.expiresAtMs) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  public getStats(): {
    size: number;
    maxSize: number;
    hits: number;
    misses: number;
    evictions: number;
    hitRate: number;
  } {
    const total = this.hits + this.misses;
    return {
      size: this.store.size,
      maxSize: this.maxSize,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRate: total > 0 ? Number((this.hits / total).toFixed(4)) : 0,
    };
  }
}

export class InFlightDeduplicator<T> {
  private readonly inflight = new Map<string, Promise<T>>();
  private coalescedCount = 0;

  public run(key: string, task: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key);
    if (existing) {
      this.coalescedCount += 1;
      return existing;
    }
    const promise = task().finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, promise);
    return promise;
  }

  public getStats(): { inFlightCount: number; coalescedCount: number } {
    return {
      inFlightCount: this.inflight.size,
      coalescedCount: this.coalescedCount,
    };
  }
}

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string = 'Operation'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${timeoutMs}ms.`);
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);
    if (typeof (timer as { unref?: () => void }).unref === 'function') {
      (timer as { unref: () => void }).unref();
    }
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  });
}

export function isRetryableGeminiError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  // Never retry auth, bad requests, invalid keys, or quota exhaustion
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('invalid_argument') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('400') ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('404') ||
    lower.includes('429')
  ) {
    return false;
  }

  // Retry only transient upstream/network instability
  return (
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('504') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('econnrefused') ||
    lower.includes('socket hang up') ||
    lower.includes('fetch failed') ||
    lower.includes('internal error') ||
    lower.includes('timeout')
  );
}

export async function retryWithBackoff<T>(
  fn: (attempt: number) => Promise<T>,
  options: {
    maxRetries?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
    jitter?: boolean;
    shouldRetry?: (err: unknown, attempt: number) => boolean;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const maxRetries = Math.min(3, Math.max(0, Math.floor(options.maxRetries ?? 2)));
  const baseDelayMs = Math.max(20, options.baseDelayMs ?? 250);
  const maxDelayMs = Math.max(baseDelayMs, options.maxDelayMs ?? 2_000);
  const shouldRetry = options.shouldRetry ?? isRetryableGeminiError;
  const jitter = options.jitter ?? true;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (options.signal?.aborted) {
      const abortErr = new Error('Operation aborted.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      const isLast = attempt >= maxRetries;
      if (isLast || !shouldRetry(err, attempt)) {
        throw err;
      }
      const expDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
      const waitMs = jitter ? Math.round(expDelay * (0.6 + Math.random() * 0.4)) : expDelay;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, waitMs);
        if (options.signal) {
          const onAbort = () => {
            clearTimeout(timer);
            const abortErr = new Error('Operation aborted.');
            abortErr.name = 'AbortError';
            reject(abortErr);
          };
          options.signal.addEventListener('abort', onAbort, { once: true });
        }
      });
    }
  }
  throw lastError;
}

export class LatencyTracker {
  private readonly capacity: number;
  private readonly samples: number[] = [];
  private cursor = 0;
  private totalCount = 0;
  private errorCount = 0;

  constructor(capacity: number = 512) {
    this.capacity = Math.max(16, Math.floor(capacity));
  }

  public record(durationMs: number, isError: boolean = false): void {
    const safeMs = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0;
    if (this.samples.length < this.capacity) {
      this.samples.push(safeMs);
    } else {
      this.samples[this.cursor] = safeMs;
      this.cursor = (this.cursor + 1) % this.capacity;
    }
    this.totalCount += 1;
    if (isError) {
      this.errorCount += 1;
    }
  }

  public getStats(): {
    totalRequests: number;
    errorCount: number;
    errorRate: number;
    sampleSize: number;
    avgMs: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
  } {
    if (this.samples.length === 0) {
      return {
        totalRequests: this.totalCount,
        errorCount: this.errorCount,
        errorRate: 0,
        sampleSize: 0,
        avgMs: 0,
        p50Ms: 0,
        p95Ms: 0,
        p99Ms: 0,
      };
    }

    const sorted = [...this.samples].sort((a, b) => a - b);
    const sum = sorted.reduce((acc, v) => acc + v, 0);
    const pick = (pct: number) => {
      const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((pct / 100) * sorted.length) - 1));
      return Number(sorted[idx].toFixed(2));
    };

    return {
      totalRequests: this.totalCount,
      errorCount: this.errorCount,
      errorRate: this.totalCount > 0 ? Number((this.errorCount / this.totalCount).toFixed(4)) : 0,
      sampleSize: sorted.length,
      avgMs: Number((sum / sorted.length).toFixed(2)),
      p50Ms: pick(50),
      p95Ms: pick(95),
      p99Ms: pick(99),
    };
  }
}

const SECRET_LIKE_PATTERN = /(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{16,}|Bearer\s+[0-9A-Za-z\-_.]{16,})/g;
const INTERNAL_PATH_PATTERN = /(?:\/[a-zA-Z0-9._-]+){2,}\.(?:ts|js|mjs|cjs|json)(?::\d+:\d+)?/g;

export function sanitizeUserError(raw: unknown): string {
  const text = raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : '';
  const trimmed = text.trim();
  if (!trimmed) {
    return 'Something went wrong while processing your request. Please try again.';
  }

  // Never dump raw JSON blobs (e.g. Firestore debug payloads) or stack traces to end users
  if (
    trimmed.startsWith('{') ||
    trimmed.includes('\n    at ') ||
    trimmed.includes('authInfo') ||
    trimmed.includes('TypeError:') ||
    trimmed.includes('ReferenceError:') ||
    trimmed.includes('SyntaxError:')
  ) {
    return 'An unexpected issue occurred while syncing or loading data. Please try again.';
  }

  const redacted = trimmed
    .replace(SECRET_LIKE_PATTERN, '[redacted]')
    .replace(INTERNAL_PATH_PATTERN, '[internal]')
    .slice(0, 220);

  if (redacted.includes('[internal]') || redacted.includes('[redacted]')) {
    return 'An internal error occurred. Please try again shortly.';
  }

  return redacted;
}
