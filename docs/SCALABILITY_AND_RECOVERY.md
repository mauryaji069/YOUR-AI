# YOUR AI — Enterprise Stability, Scalability & Recovery Blueprint

## 1. Current Verified Safeguards (Implemented in Code)
- **Stateless Request Handling**: Express chat, title, and study-tool endpoints keep no user session state in server memory (`store: false` on Gemini calls).
- **Crash Prevention**:
  - Global `unhandledRejection` / `uncaughtException` structured logging guards.
  - Graceful `SIGTERM` / `SIGINT` shutdown honoring active SSE connections (10s force-exit fallback).
  - HTTP `keepAliveTimeout` (65s) and `headersTimeout` (66s) tuned for reverse proxies/Cloud Run.
  - Frontend `ErrorBoundary` with sanitized messages + `window` `error`/`unhandledrejection` listeners (browser extension noise filtered).
- **Gemini Resilience & Cost Control**:
  - Cached `GoogleGenAI` client, strict 32s timeouts, bounded exponential backoff retries (max 1 retry for transient `502`/`503`/`504`/network errors — zero infinite loops and never retrying `400`/`403`/`429` quota errors).
  - `CircuitBreaker` (5 consecutive transient failures opens circuit for 25s, half-open single probe recovery) returning clean `503` + `Retry-After`.
  - Bounded TTL response caching + in-flight request deduplication for `/api/title` and idempotent `/api/student/generate` requests.
  - Maximum SSE output length cap (80,000 chars) + client-disconnect stream cleanup.
- **Security Hardening**:
  - `trust proxy = 1`, `x-powered-by` disabled, `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups` (no `X-Frame-Options` so iframe embedding works).
  - Route-scoped JSON body limits (`12mb` `/api/chat`, `512kb` tools/SVG, `256kb` `/api/title`), sanitized JSON error responses (no stack traces, raw SDK messages, or API keys leaked to clients).
  - Tiered per-IP sliding-window rate limiting on all AI/read endpoints with bounded key maps & periodic pruning.
  - `HttpOnly` quota cookies using `SameSite=None; Secure; Partitioned` on HTTPS (`Lax` on HTTP local dev).
- **Frontend Stability & Performance**:
  - `React.lazy` + `Suspense` code splitting for `ExploreView`, `SvgStudioView`, `SettingsView`, `HelpView`, and `StudentToolkitModal`.
  - Vendor chunk splitting (`vendor-react`, `vendor-firebase`, `vendor-math`, `vendor-markdown`, `vendor-icons`).
  - Synchronous duplicate-submit guard (`sendingRef`) and automatic prompt/attachment restoration if a chat turn fails.
- **Database Optimization**:
  - Removed wasted boot-time Firestore `test/connection` read.
  - Transactional `ensureUserProfile` preventing multi-tab race conditions.
  - Cursor-based pagination helpers (`listConversationsPage`, `listMessagesPage`), bounded client read caches invalidated on writes, looping batch deletes (up to 500 messages/conversation), and checked-in `firestore.indexes.json`.
- **Observability & Probes**:
  - `/api/health`, `/api/health/live`, `/api/health/ready`, and `/api/metrics` (uptime, RSS/heap MB, CPU ms, active SSE streams, latency avg/p50/p95/p99, circuit state, cache hit rates, rate-limit drops — zero PII or secrets).

## 2. Current Hosting Limitations (Be Honest)
- **Single-instance in-memory state**: Rate limiters, circuit breaker, TTL caches, and `.data/image_usage.json` live inside each Node process. Across horizontally scaled replicas, rate limits/quotas are per-instance until moved to Redis/Memorystore or Firestore transactions.
- **Gemini API Quotas**: Underlying throughput is strictly bounded by the configured Gemini API tier RPM/RPD/TPM limits.
- **Capacity Claim Boundary**: Only concurrency tested directly on localhost (`scripts/load-test.mjs` against health probes) is verified. Higher tiers (`1k`–`1M` concurrent, `1B` registered) require the infrastructure upgrades and staging load tests below.

## 3. Progressive Scaling Roadmap
| Stage | Target | Required Infrastructure Upgrades |
| --- | --- | --- |
| Tier 1 | 1,000 concurrent | Cloud Run autoscaling (2–10 instances, 1–2 vCPU, 1–2 GB RAM, `concurrency=80`), deploy `firestore.indexes.json`, move quota store from `.data/image_usage.json` to Firestore or Memorystore Redis, upgrade Gemini to Pay-As-You-Go Tier 1/2. |
| Tier 2 | 10,000 concurrent | Redis/Memorystore for distributed rate limits, caches, and daily quotas; Cloud Armor WAF/DDoS protection; Global HTTPS Load Balancer + Cloud CDN for hashed `dist/assets/*`; Cloud Monitoring alerts (`p95 > 2s`, `5xx > 1%`, circuit-open). |
| Tier 3 | 100,000 concurrent | Multi-region Cloud Run behind Global LB; Pub/Sub + worker pool for heavy generation tasks; dedicated streaming proxy layer; regional Gemini endpoint failover / provisioned throughput; Firestore read-heavy summaries & TTL archival policies. |
| Tier 4 | 1M concurrent → 1B registered | Partitioned multi-region architecture (Spanner/Bigtable or sharded Firestore + dedicated OLTP store), edge caching/auth validation at CDN, tiered token/compute quota service, dedicated AI inference capacity pools, automated chaos & failover drills. |

## 4. Zero Data Loss, Backup & Recovery
- **Automated Backups**: Enable daily scheduled Firestore exports to a versioned Cloud Storage bucket (`gs://<project>-firestore-backups`) with retention (30 days daily + 12 months monthly) and Point-in-Time Recovery (PITR, 7-day window).
- **Restore Procedure**: Test restores quarterly into a staging database via `gcloud firestore import gs://<bucket>/<export-prefix>` before promoting or selectively recovering documents.
- **Safe Migrations**: Always add optional fields backward-compatibly, deploy updated `firestore.rules` + `firestore.indexes.json` before shipping writes that depend on them, and keep rollback tags for every Cloud Run revision.
- **Data Consistency**: Use `runTransaction` for profile creation/counters and bounded `writeBatch` loops (≤ 500 ops/batch) for subcollection cleanup.

## 5. Staging Load Test Guide (Do NOT run against unapproved production)
Run local non-destructive health probe benchmarks:
```bash
node scripts/load-test.mjs --concurrency 100 --duration 5 --path /api/health/live
node scripts/load-test.mjs --concurrency 250 --duration 5 --path /api/health/live
```
For staging `1,000 → 10,000 → 100,000` concurrent tests, use **k6** or **Artillery** from a separate load-generator VPC/VM against a staging environment with a mock/stubbed upstream AI endpoint so real API quotas are not exhausted:
- Verify `p95 < 150ms` for non-AI routes and `errorRate < 0.5%`.
- Verify autoscaler adds replicas smoothly before CPU > 70% or heap > 80%.
- Verify circuit breaker opens cleanly and recovers after simulated upstream `503` injection.
