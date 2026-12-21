# TokenTrim System Architecture (`ARCHITECTURE.md`)

**TokenTrim** (by **Meterline**) is a deterministic LLM cost optimization calculator and lead-generation web application. It combines a client-interactive workload editor, an optional server-side plain-English parser (`gemini-3.5-flash-lite`), a 100% deterministic 5-lever cost engine, Neon Serverless Postgres persistence, Resend transactional email delivery, and zero-PII public audit snapshots at `/r/[id]`.

---

## 1. System Architecture

```mermaid
flowchart TB
    Browser["Browser Client (WorkloadForm & ResultsDashboard)"]
    LocalStorage["Browser localStorage (tokentrim.workload.draft.v1, zero PII)"]

    subgraph NextApp["Next.js 16.5.2 App Router (Vercel Serverless)"]
        HomePage["GET / (Server Page + Metadata + opengraph-image)"]
        IntakeAPI["POST /api/intake (Zod + Fail-Closed Guards)"]
        ReportsAPI["POST /api/reports (Server Recomputation)"]
        LeadsAPI["POST /api/leads (Honeypot + Snapshot + Email)"]
        SharePage["GET /r/[id] (force-dynamic, noindex, zero PII)"]
        Engine["Deterministic 5-Lever Cost Engine (src/lib/cost-engine/)"]
        Catalog["Verified 23-Model Catalog (src/data/models.ts)"]
    end

    Gemini["Google Gemini API (gemini-3.5-flash-lite, 12s timeout)"]
    Resend["Resend API (HTML + Text Audit Email, 8s timeout)"]

    subgraph NeonDB["Neon Serverless Postgres (@neondatabase/serverless)"]
        IntakeLimits["intake_rate_limits (10/hr/hashed IP)"]
        DailyUsage["intake_daily_usage ($5.00/day + 500 req/day)"]
        ApiLimits["api_rate_limits (20/hr reports, 5/hr leads)"]
        AuditReports["audit_reports (Zero PII: workload_json, result_json)"]
        LeadsTable["leads (PII isolated: email, name, company, report_id FK)"]
    end

    Browser <-->|"Draft autosave (no raw prompts)"| LocalStorage
    Browser -->|"Calculate deterministic savings"| Engine
    Engine --- Catalog
    HomePage --> Browser

    Browser -->|"POST { text } (<= 2,000 chars)"| IntakeAPI
    IntakeAPI -->|"Atomic rate + budget check"| IntakeLimits
    IntakeAPI -->|"Pre-reserve 6,020 microdollars"| DailyUsage
    IntakeAPI -->|"x-goog-api-key + structured JSON"| Gemini
    Gemini -->|"Extracted lines + inferredFields"| IntakeAPI
    IntakeAPI -->|"Reconcile usageMetadata"| DailyUsage
    IntakeAPI -->|"Draft lines + Inferred badges"| Browser

    Browser -->|"POST { workload }"| ReportsAPI
    ReportsAPI -->|"Atomic 20/hr check"| ApiLimits
    ReportsAPI -->|"Re-validate & recompute"| Engine
    ReportsAPI -->|"Insert 128-bit ID snapshot"| AuditReports

    Browser -->|"POST { email, name?, company?, workload | reportId }"| LeadsAPI
    LeadsAPI -->|"Atomic 5/hr check"| ApiLimits
    LeadsAPI -->|"Create or reuse snapshot"| AuditReports
    LeadsAPI -->|"Insert lead row"| LeadsTable
    LeadsAPI -->|"Send /r/[id] summary"| Resend

    SharePage -->|"Read strictly from audit_reports"| AuditReports
```

---

## 2. Data Flow: Plain-English Input to Shareable Report

1. **Optional Plain-English Intake (`POST /api/intake`):**
   - A visitor enters a free-text workload description (`<= 2,000` characters, `<= 16,384` raw UTF-8 bytes) in `src/components/WorkloadForm.tsx`. Raw intake text stays strictly in React state and is never written to `localStorage` or Postgres.
   - `POST /api/intake` enforces the fail-closed `AI_INTAKE_ENABLED === "true"` switch, per-IP rate limiting, and atomic daily budget reservation before calling `gemini-3.5-flash-lite` (`src/lib/intake/gemini-client.ts`).
   - `buildIntakePrompts` (`src/lib/intake/prompt.ts`) wraps visitor text in `<untrusted_workload_description>` delimiters (escaping embedded tags) and injects the exact model IDs from `src/data/models.ts`.
   - Gemini returns JSON constrained by `GEMINI_WORKLOAD_JSON_SCHEMA`; the server re-validates every line with strict Zod schemas (`z.strictObject` in `src/lib/intake/index.ts` and `src/lib/workload-schema.ts`), rejects `rejected: true` / empty outputs / fabricated all-9-fields-inferred rows (`422 INVALID_AI_OUTPUT`), and returns `extractedLines` with `inferredFields` for human review.
2. **Human Review & Client Draft Persistence:**
   - Extracted values populate `WorkloadForm` with `"Inferred"` badges on estimated fields so engineers verify or edit every field before any cost math runs.
   - Form edits autosave to `localStorage` (`tokentrim.workload.draft.v1`, `schemaVersion: 1`) via `src/lib/workload-draft-store.ts` with strict sanitization (`MAX_WORKLOAD_LINES = 20`, zero PII).
3. **Deterministic 5-Lever Cost Engine (`src/lib/cost-engine/index.ts`):**
   - Clicking **Calculate deterministic savings** runs `calculateWorkloadCost()` across all validated lines in strict sequential order:
     1. **Model Downgrade:** Globally cheapest model meeting the requested quality bar (`must stay frontier`, `good enough is fine`, `cheapest that works`), with deterministic tier escalation (`smallest -> mid-tier -> flagship`) when no lower-tier model qualifies for a task, plus a current-model cost guard (never upgrades cost).
     2. **Task Routing:** Active only when `qualityRequirement === "good enough is fine"` and the post-downgrade model is not already `smallest`; routes a task-specific split (`ROUTING_SPLIT_BY_TASK`: `15%` to `50%`) to the cheapest qualifying `smallest` model (same-provider preferred, cross-provider flagged).
     3. **Prompt Caching:** Applied per active segment (`primary` and `routed`) at `95%` cache-hit / `5%` cache-write on `repeatedPrefixShare` when `requestsPerMonth >= 2` and `supportsCaching` is `true`.
     4. **Batch Pricing:** Applied per active segment on `deferrableShare` using each model's documented `batchDiscount` (`0%` on DeepSeek and Together AI text models) and `batchStacksWithCache` flag (`false` on Mistral so cached prefix tokens are not double-discounted).
     5. **Meterline Committed Capacity:** Flat `20%` discount applied last to remaining self-serve spend and surfaced separately from self-serve API savings.
   - Invariant: `Baseline Spend - Σ(Lever Savings) = Optimised Spend` holds with zero double-counting.
4. **Server-Recomputed Snapshot & Lead Isolation (`POST /api/reports`, `POST /api/leads`, `GET /r/[id]`):**
   - `POST /api/reports` (`<= 32,768` UTF-8 bytes) re-validates the workload lines, ignores any client-supplied dollar figures, recomputes `WorkloadCostResult` on the server via `createReportSnapshot()` (`src/lib/reports/repository.ts`), and inserts a 128-bit random base64url ID (`randomBytes(16).toString("base64url")`) into `audit_reports`.
   - `POST /api/leads` short-circuits spam honeypot (`website`) submissions with HTTP `200`, validates email/name/company, checks `resolveShareOrigin()` before any DB write, reuses an existing `reportId` or creates a new `audit_reports` row, HTML-escapes and CRLF-sanitizes the email (`buildReportEmail`), sends via Resend (`EMAIL_DELIVERY_ENABLED === "true"`), and stores PII exclusively in `leads` (`report_id` foreign key).
   - `GET /r/[id]` (`src/app/r/[id]/page.tsx`) queries strictly `audit_reports` (never `leads`), renders the read-only `ResultsDashboard`, and sets `robots: { index: false, follow: false }`.

---

## 3. Tech Stack & Rationale

| Layer | Choice | Why Chosen |
| :--- | :--- | :--- |
| **App Framework** | `Next.js 16.5.2` (App Router) + `React 19` | Server Components minimize client JS for Mobile Lighthouse; built-in Route Handlers keep API keys and cost recomputation server-side; native `next/og` (`ImageResponse`), `sitemap.ts`, and `robots.ts` avoid extra dependencies (ADR-0001). |
| **Language & Validation** | `TypeScript 5.9` + `Zod 4` | Strict end-to-end typing and `z.strictObject` runtime schemas across form drafts, AI intake payloads, report persistence, and lead capture. |
| **Styling** | `Tailwind CSS 4` | Zero-runtime utility CSS without heavyweight UI library bundle overhead. |
| **Database** | `Neon Serverless Postgres` (`@neondatabase/serverless`) | HTTP-based serverless queries work cleanly in Vercel functions without connection-pool exhaustion, avoiding Supabase free-tier auto-pausing while enabling atomic SQL rate/budget upserts (ADR-0003). |
| **AI Intake** | `Gemini 3.5 Flash-Lite` (REST API) | Permanent Google AI Studio Free Tier endpoint with no announced shutdown date (`$0.30/1M` input, `$2.50/1M` output shadow accounting) and `thinkingLevel: "MINIMAL"` structured JSON output (ADR-0003). |
| **Transactional Email** | `Resend` (`resend`) | Simple TypeScript SDK with `AbortSignal.timeout` support and clean fail-closed local toggling (`EMAIL_DELIVERY_ENABLED`). |
| **Testing & CI** | `Vitest 5` + `ESLint` + GitHub Actions | Fast sub-2-second unit and mocked route guardrail suite (70 tests across 18 files) running on every push and PR via `.github/workflows/ci.yml`. |

---

## 4. Cost Safety ($\le \$5/\text{day}$), Latency Bounds & Security Guardrails

### Hard Limits Implemented in Code

| Guardrail | Configured Limit | Enforcement & Storage |
| :--- | :--- | :--- |
| **Intake kill-switch** | Must be `AI_INTAKE_ENABLED=true` | `isAiIntakeEnabled()` fails closed (`503 AI_DISABLED`); missing `GEMINI_API_KEY` returns `503 AI_UNCONFIGURED`. |
| **Intake payload & length caps** | `16,384` UTF-8 bytes raw body; `2,000` chars `text` | `src/app/api/intake/route.ts` (`400 INPUT_TOO_LONG`) before calling Gemini. |
| **Intake per-IP rate limit** | `10` requests / hour / hashed IP | `PostgresIntakeGuardStore` (`intake_rate_limits` fixed-window atomic `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`) using `hashVisitorIp` (HMAC-SHA-256 with `IP_HASH_SECRET`, deterministic SHA-256 fallback); returns `429 RATE_LIMITED` + `Retry-After`. |
| **Hard `$5.00/day` LLM spend cap** | `$5.00/day` (`5,000,000` microdollars) + `500` requests/day | `PostgresIntakeGuardStore.reserveDailyBudget()` atomically reserves `6,020` microdollars (`3,000` input + `2,048` output worst-case tokens at `$0.30/$2.50` per 1M) in `intake_daily_usage` **before** calling Gemini, then reconciles `usageMetadata` post-call. Even at `500` max daily requests, worst-case daily spend is capped at `$3.01/day <= $5.00/day`. |
| **Intake latency & output cap** | `12,000 ms` timeout; `2,048` max output tokens; `thinkingLevel: "MINIMAL"` | `AbortSignal.timeout(12_000)` returns `504 UPSTREAM_TIMEOUT` with `fallbackToManual: true`. |
| **Report & lead body caps** | `32,768` UTF-8 bytes (`application/json` required) | Streaming byte reader `readJsonBodyWithByteLimit()` cancels oversized streams (`413 PAYLOAD_TOO_LARGE`). |
| **Report & lead IP rate limits** | `20/hr` (`POST /api/reports`), `5/hr` (`POST /api/leads`) | `checkAndConsumeApiRateLimit()` on `api_rate_limits` (`429 RATE_LIMITED` + `Retry-After`). |
| **Email timeout & fail-closed toggle** | `EMAIL_DELIVERY_ENABLED=true` required; `8,000 ms` timeout | `sendReportEmail()` skips cleanly when disabled/unconfigured and marks `email_status = 'failed'` without blocking snapshot creation (`201`) on Resend outage. |
| **Canonical share origin guard** | `NEXT_PUBLIC_APP_URL` → `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` | `resolveShareOrigin()` refuses untrusted non-loopback `Host`/`X-Forwarded-Host` headers in production (`503`) before any DB write or email send. |
| **HTTP security headers** | `nosniff`, `DENY`, `strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, `Cache-Control: no-store` (`/api/:path*`) | Configured in `next.config.ts`. |

### Exact Cap-Hit & Outage Behavior (Graceful Degradation)
- **Production DB missing/down on `/api/intake`:** Fails closed with HTTP `503 GUARD_UNAVAILABLE` (`fallbackToManual: true`)—never falls back to process-local memory in `NODE_ENV === "production"`, and never calls Gemini.
- **Daily cap (`$5.00/day` or `500/day`) or hourly IP cap hit:** Returns HTTP `429` (`DAILY_CAP_REACHED` or `RATE_LIMITED` with `Retry-After`) and `fallbackToManual: true`; `WorkloadForm` shows a non-destructive notice and leaves existing manual draft lines intact so deterministic calculations continue working with AI completely off.
- **Gemini timeout, upstream `5xx`, or schema/groundedness failure:** Keeps the `6,020`-microdollar reservation on errors/timeouts (preventing retry amplification), returns `504`/`502`/`422` (`fallbackToManual: true`) with zero leaked keys or stack traces, and falls back to the manual form.

---

## 5. Scaling to 10,000 Reports / Day

At `10,000` reports/day (~`7` reports/minute average, ~`30–70` reports/minute peak), the deterministic cost engine (`~1 ms` pure CPU per request) scales effortlessly, while three edges would need architectural upgrades:

1. **Database Connection & Write Throughput (Neon Postgres):**
   - Replace per-request HTTP `neon()` calls with Neon's PgBouncer pooled endpoint + prepared statements, and move `intake_rate_limits` / `api_rate_limits` from Postgres row upserts to **Upstash Redis** (sliding-window atomic Lua scripts) so rate-limit traffic never hits Postgres write IOPS.
   - Add a scheduled cleanup job (e.g., Vercel Cron) purging `rate_limits` rows older than 24 hours and archiving stale `audit_reports` (`> 180` days) or moving cold report payloads to object storage (R2/S3).
2. **Shareable Report Read Caching (`/r/[id]`):**
   - `audit_reports` rows are immutable once written. Switch `/r/[id]` from `force-dynamic` uncached Postgres reads to `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` (or Next.js `'use cache'` / `revalidateTag` keyed by `id`) behind Vercel CDN, cutting Postgres read load by >95% for viral links.
3. **Plain-English Intake Budget & Queueing:**
   - `500` free-tier Gemini requests/day is sufficient for ~5% intake usage at 10k reports/day only if most visitors use the manual form; for heavier AI intake adoption, switch to a paid tier with **separate per-workspace/key quota**, keep the atomic USD daily ceiling (raised intentionally via config), add response caching by normalized prompt hash in Redis for repeat sample descriptions, and move Resend email sending onto an async background queue (e.g., Upstash QStash / Inngest) with retries so `POST /api/leads` stays `< 150 ms` p95.
