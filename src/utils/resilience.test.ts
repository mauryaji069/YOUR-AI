import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BoundedTtlCache,
  CircuitBreaker,
  InFlightDeduplicator,
  isRetryableGeminiError,
  LatencyTracker,
  retryWithBackoff,
  sanitizeUserError,
  SlidingWindowRateLimiter,
  withTimeout,
} from './resilience.ts';

test('SlidingWindowRateLimiter allows up to limit, throttles excess, resets after window', () => {
  const limiter = new SlidingWindowRateLimiter({ maxRequests: 3, windowMs: 1000, maxKeys: 100 });
  assert.equal(limiter.check('ip-1', 0).allowed, true);
  assert.equal(limiter.check('ip-1', 100).allowed, true);
  const third = limiter.check('ip-1', 200);
  assert.equal(third.allowed, true);
  assert.equal(third.remaining, 0);

  const blocked = limiter.check('ip-1', 300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  assert.equal(limiter.getStats().droppedTotal, 1);

  // Other key is independent
  assert.equal(limiter.check('ip-2', 300).allowed, true);

  // After window expires for oldest entry (0 + 1000 = 1000)
  assert.equal(limiter.check('ip-1', 1001).allowed, true);

  // Pruning clears stale entries
  assert.ok(limiter.prune(5000) >= 2);
  assert.equal(limiter.getStats().activeKeys, 0);
});

test('SlidingWindowRateLimiter caps keys to prevent unbounded memory growth', () => {
  const limiter = new SlidingWindowRateLimiter({ maxRequests: 2, windowMs: 10_000, maxKeys: 100 });
  for (let i = 0; i < 150; i += 1) {
    limiter.check(`user-${i}`, i);
  }
  assert.equal(limiter.getStats().activeKeys, 100);
});

test('CircuitBreaker transitions closed -> open -> half_open -> closed', () => {
  const breaker = new CircuitBreaker({ failureThreshold: 2, resetTimeoutMs: 5000 });
  assert.equal(breaker.canExecute(0), true);
  assert.equal(breaker.getSnapshot(0).state, 'closed');

  breaker.recordFailure(100);
  assert.equal(breaker.getSnapshot(100).state, 'closed');

  breaker.recordFailure(200);
  assert.equal(breaker.getSnapshot(200).state, 'open');
  assert.equal(breaker.canExecute(1000), false);
  assert.ok(breaker.getSnapshot(1000).retryAfterSec >= 4);

  // Wait past reset timeout -> half_open probe allowed once
  assert.equal(breaker.canExecute(5300), true);
  assert.equal(breaker.getSnapshot(5300).state, 'half_open');
  assert.equal(breaker.canExecute(5301), false);

  // Failed probe re-opens circuit
  breaker.recordFailure(5400);
  assert.equal(breaker.getSnapshot(5400).state, 'open');

  // Successful probe closes circuit
  assert.equal(breaker.canExecute(10_500), true);
  breaker.recordSuccess();
  assert.equal(breaker.getSnapshot(10_600).state, 'closed');
  assert.equal(breaker.getSnapshot(10_600).consecutiveFailures, 0);
});

test('BoundedTtlCache caches, expires by TTL, and evicts LRU entries', () => {
  const cache = new BoundedTtlCache<string>({ maxSize: 10, defaultTtlMs: 1000 });
  cache.set('k1', 'v1', 1000, 0);
  assert.equal(cache.get('k1', 500), 'v1');
  assert.equal(cache.get('k1', 1001), undefined);

  for (let i = 0; i < 15; i += 1) {
    cache.set(`item-${i}`, `val-${i}`, 5000, 2000);
  }
  const stats = cache.getStats();
  assert.equal(stats.size, 10);
  assert.ok(stats.evictions >= 5);
  assert.equal(cache.get('item-0', 2000), undefined);
  assert.equal(cache.get('item-14', 2000), 'val-14');

  cache.clearPrefix('item-1');
  assert.equal(cache.get('item-14', 2000), undefined);
});

test('InFlightDeduplicator coalesces identical concurrent calls and cleans up', async () => {
  const dedup = new InFlightDeduplicator<number>();
  let executions = 0;

  const task = async () => {
    executions += 1;
    await new Promise((r) => setTimeout(r, 25));
    return 42;
  };

  const results = await Promise.all([
    dedup.run('same', task),
    dedup.run('same', task),
    dedup.run('same', task),
  ]);
  assert.deepEqual(results, [42, 42, 42]);
  assert.equal(executions, 1);
  assert.equal(dedup.getStats().inFlightCount, 0);
  assert.equal(dedup.getStats().coalescedCount, 2);

  // Subsequent run executes fresh after completion
  const next = await dedup.run('same', task);
  assert.equal(next, 42);
  assert.equal(executions, 2);
});

test('retryWithBackoff succeeds on transient failure and stops on non-retryable or maxRetries', async () => {
  let attempts = 0;
  const ok = await retryWithBackoff(
    async () => {
      attempts += 1;
      if (attempts < 2) throw new Error('503 Service Unavailable');
      return 'done';
    },
    { maxRetries: 2, baseDelayMs: 20, maxDelayMs: 50, jitter: false }
  );
  assert.equal(ok, 'done');
  assert.equal(attempts, 2);

  let nonRetryAttempts = 0;
  await assert.rejects(
    retryWithBackoff(
      async () => {
        nonRetryAttempts += 1;
        throw new Error('403 API_KEY_INVALID');
      },
      { maxRetries: 3, baseDelayMs: 20, jitter: false }
    )
  );
  assert.equal(nonRetryAttempts, 1);

  let exhaustedAttempts = 0;
  await assert.rejects(
    retryWithBackoff(
      async () => {
        exhaustedAttempts += 1;
        throw new Error('504 Gateway Timeout');
      },
      { maxRetries: 2, baseDelayMs: 20, maxDelayMs: 40, jitter: false }
    )
  );
  assert.equal(exhaustedAttempts, 3);
});

test('isRetryableGeminiError accurately classifies transient vs terminal errors', () => {
  assert.equal(isRetryableGeminiError(new Error('503 overloaded')), true);
  assert.equal(isRetryableGeminiError(new Error('fetch failed ECONNRESET')), true);
  assert.equal(isRetryableGeminiError(new Error('429 RESOURCE_EXHAUSTED quota')), false);
  assert.equal(isRetryableGeminiError(new Error('400 INVALID_ARGUMENT')), false);
  assert.equal(isRetryableGeminiError(new Error('403 API_KEY_INVALID')), false);
});

test('withTimeout rejects slow promises with TimeoutError', async () => {
  const fast = await withTimeout(Promise.resolve('ok'), 200, 'FastOp');
  assert.equal(fast, 'ok');

  await assert.rejects(
    withTimeout(new Promise((r) => setTimeout(r, 200)), 25, 'SlowOp'),
    /timed out/i
  );
});

test('LatencyTracker computes bounded percentile metrics accurately', () => {
  const tracker = new LatencyTracker(100);
  for (let i = 1; i <= 100; i += 1) {
    tracker.record(i, i % 25 === 0);
  }
  const stats = tracker.getStats();
  assert.equal(stats.totalRequests, 100);
  assert.equal(stats.errorCount, 4);
  assert.equal(stats.errorRate, 0.04);
  assert.equal(stats.p50Ms, 50);
  assert.equal(stats.p95Ms, 95);
  assert.equal(stats.p99Ms, 99);
});

test('sanitizeUserError redacts secrets, stacks, internal paths, and raw JSON', () => {
  assert.match(
    sanitizeUserError('Error calling AIzaSyDUMMYKEY12345678901234567'),
    /internal error/i
  );
  assert.match(
    sanitizeUserError('{"error":"permission denied","authInfo":{"email":"a@b.com"}}'),
    /unexpected issue/i
  );
  assert.match(
    sanitizeUserError('TypeError: cannot read properties of undefined'),
    /unexpected issue/i
  );
  assert.match(
    sanitizeUserError('Failed at /app/applet/server.ts:123:45'),
    /internal error/i
  );
  assert.equal(
    sanitizeUserError('Please enter a topic name.'),
    'Please enter a topic name.'
  );
});
