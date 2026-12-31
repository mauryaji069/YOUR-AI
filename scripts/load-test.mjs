#!/usr/bin/env node
/**
 * Non-destructive progressive HTTP load tester for YOUR AI.
 * Targets safe local health/read endpoints by default so Gemini quota
 * and production traffic are never impacted.
 *
 * Usage:
 *   node scripts/load-test.mjs --concurrency 100 --duration 5 --path /api/health/live
 */

import http from 'node:http';
import https from 'node:https';
import { performance } from 'node:perf_hooks';

function parseArgs(argv) {
  const args = {
    baseUrl: 'http://localhost:3000',
    path: '/api/health/live',
    concurrency: 100,
    durationSec: 5,
    timeoutMs: 5000,
  };
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    const val = argv[i + 1];
    if (key === '--base-url' && val) args.baseUrl = val;
    if (key === '--path' && val) args.path = val;
    if (key === '--concurrency' && val) args.concurrency = Math.max(1, Math.min(2000, Number(val) || 100));
    if (key === '--duration' && val) args.durationSec = Math.max(1, Math.min(60, Number(val) || 5));
    if (key === '--timeout' && val) args.timeoutMs = Math.max(500, Math.min(30000, Number(val) || 5000));
  }
  return args;
}

function isSafeTarget(url) {
  const host = url.hostname.toLowerCase();
  const safeHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const safePath =
    url.pathname === '/api/health' ||
    url.pathname === '/api/health/live' ||
    url.pathname === '/api/health/ready' ||
    url.pathname === '/api/metrics' ||
    url.pathname === '/api/image-usage';
  return safeHost && safePath;
}

function fetchJson(targetUrl) {
  const client = targetUrl.protocol === 'https:' ? https : http;
  return new Promise((resolve) => {
    const req = client.get(targetUrl, { timeout: 3000 }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch {
          resolve(null);
        }
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

function sendOne(targetUrl, agent, timeoutMs) {
  const client = targetUrl.protocol === 'https:' ? https : http;
  const start = performance.now();
  return new Promise((resolve) => {
    const req = client.get(targetUrl, { agent, timeout: timeoutMs }, (res) => {
      res.resume();
      res.on('end', () => {
        resolve({ status: res.statusCode ?? 0, latencyMs: performance.now() - start, error: false });
      });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, latencyMs: performance.now() - start, error: true, reason: 'timeout' });
    });
    req.on('error', () => {
      resolve({ status: 0, latencyMs: performance.now() - start, error: true, reason: 'network' });
    });
  });
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

async function main() {
  const args = parseArgs(process.argv);
  const targetUrl = new URL(args.path, args.baseUrl);
  if (!isSafeTarget(targetUrl)) {
    console.error('Refusing load test: only localhost safe non-AI health/read endpoints are permitted.');
    process.exit(1);
  }

  const metricsUrl = new URL('/api/metrics', args.baseUrl);
  const beforeMetrics = await fetchJson(metricsUrl);

  const client = targetUrl.protocol === 'https:' ? https : http;
  const agent = new client.Agent({ keepAlive: true, maxSockets: args.concurrency });

  const latencies = [];
  const statusCounts = {};
  let total = 0;
  let errors = 0;
  const endTimeMs = Date.now() + args.durationSec * 1000;
  const testStart = performance.now();

  const worker = async () => {
    while (Date.now() < endTimeMs) {
      const result = await sendOne(targetUrl, agent, args.timeoutMs);
      total += 1;
      latencies.push(result.latencyMs);
      const codeKey = String(result.status || 'ERR');
      statusCounts[codeKey] = (statusCounts[codeKey] ?? 0) + 1;
      if (result.error || result.status >= 500) {
        errors += 1;
      }
    }
  };

  await Promise.all(Array.from({ length: args.concurrency }, () => worker()));
  agent.destroy();

  const elapsedSec = (performance.now() - testStart) / 1000;
  latencies.sort((a, b) => a - b);
  const avgMs = latencies.length > 0
    ? Number((latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2))
    : 0;

  const afterMetrics = await fetchJson(metricsUrl);

  const report = {
    target: targetUrl.toString(),
    concurrency: args.concurrency,
    durationSec: Number(elapsedSec.toFixed(2)),
    totalRequests: total,
    requestsPerSec: Number((total / Math.max(elapsedSec, 0.001)).toFixed(1)),
    errorCount: errors,
    errorRatePct: Number(((errors / Math.max(total, 1)) * 100).toFixed(2)),
    latencyMs: {
      avg: avgMs,
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      p99: percentile(latencies, 99),
      max: latencies.length > 0 ? Number(latencies[latencies.length - 1].toFixed(2)) : 0,
    },
    statusCounts,
    serverMemoryBeforeMb: beforeMetrics?.memoryMb ?? null,
    serverMemoryAfterMb: afterMetrics?.memoryMb ?? null,
    serverCpuDeltaMs:
      beforeMetrics?.cpuMs && afterMetrics?.cpuMs
        ? {
            user: Number((afterMetrics.cpuMs.user - beforeMetrics.cpuMs.user).toFixed(1)),
            system: Number((afterMetrics.cpuMs.system - beforeMetrics.cpuMs.system).toFixed(1)),
          }
        : null,
  };

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
