# Automated Test Suite (`TESTS.md`)

TokenTrim uses **Vitest** (`vitest run`) for fast, deterministic unit and API route guardrail tests.

## How to Run

```bash
npm test
```

Run alongside static checks (also enforced in `.github/workflows/ci.yml`):

```bash
npm run lint
npm run type-check
npm test
```

---

## Test Inventory (70 Tests Across 18 Files)

### 1. `src/lib/cost-engine/cost-engine.test.ts` (7 Tests — Deterministic 5-Lever Cost Engine)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `applies the 5-lever sequential waterfall without double-counting and separates self-serve vs Meterline totals` | Verifies exact sequential math (`Model Downgrade → Routing → Prompt Caching → Batch Pricing → Meterline 20%`) on a `gpt-6.3-astra` chat workload under `good enough is fine`, asserting `Baseline Spend - Σ(Lever Savings) = Optimised Spend`, separate `selfServeSavings` / `selfServeOptimisedSpend` vs `meterlineCommitted`, `> $1,000/mo` `meterline-call` CTA tier, `routerOverheadDisclosure`, and `(cross-provider)` placement on the downgrade model in `reason`. |
| 2 | `sets routing to $0 for must stay frontier and stacks Anthropic batch with prompt caching` | Confirms `must stay frontier` produces `0%` routing (`$0` routing savings, `routerOverheadDisclosure: null`) and verifies Anthropic's `batchStacksWithCache: true` applies the 50% Batch discount on top of post-caching spend on `claude-opus-5-5`. |
| 3 | `enforces supportsBatch: false on DeepSeek and Together AI text models and respects batchStacksWithCache: false on Mistral` | Verifies `$0` Batch savings on `deepseek-v4-pro` and `zai-org/GLM-5.3-Flash` (`supportsBatch: false`), verifies `mistral-large-4-0` (`batchStacksWithCache: false`) does not stack Batch onto already-cached prefix tokens, and verifies cross-provider routing fallback (`routingIsCrossProvider: true`, `hasCrossProviderRecommendations: true`) when `deepseek-flash` routes `classification/extraction` (50% split). |
| 4 | `never picks an unqualified model for code generation or agentic/multi-step under cheapest that works and escalates deterministically` | Proves `cheapest that works` never selects disqualified smallest models (`ministral-3-3b-25-12`, `Qwen/Qwen3.5-9B`) for `code generation`, enforces `0%` routing, deterministically escalates `smallest → mid-tier` (`gpt-6.1-terra`) for `agentic/multi-step` where zero smallest models qualify, and excludes disqualified models from `topOptions`. |
| 5 | `enforces current-model cost guard (already-smallest gets $0 routing) and surfaces quality warnings for unqualified current models` | Confirms an already-smallest model (`gpt-6-luna`) under `good enough is fine` is kept (`$0` downgrade, `$0` routing, `< $50/mo` `price-drop-alert` CTA tier), and confirms an unqualified current model (`ministral-3-3b-25-12` on `code generation`) emits a `qualityWarning` without inventing downgrade or routing savings. |
| 6 | `aggregates multi-line workloads, applies per-task ROUTING_SPLIT_BY_TASK ratios, and returns top-3 benchmark-backed options` | Verifies multi-line aggregation across `RAG/Q&A` (30% split) and `summarisation` (35% split), ascending-cost `topOptions` with `benchmarkSourceIds` and `tradeoffNote`, non-negative lever invariants, `standard` (`$50–$1,000/mo`) CTA tier, and annual savings calculations. |
| 7 | `handles zero/single-request edge cases safely and throws on unknown model IDs` | Confirms a 1-request/month workload yields `$0` prompt caching savings (no cache reads), a 0-request workload yields `$0` spend/savings cleanly, and unknown `modelId` inputs throw an explicit error. |

### 2. `src/data/models.test.ts` (4 Tests — Verified Model Catalog Integrity)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `covers at least 6 required providers and at least 18 distinct models` | Asserts all 6 providers (`openai`, `anthropic`, `google`, `mistral`, `deepseek`, `together`), unique model IDs, and `>= 18` models (23 active models). |
| 2 | `represents DeepSeek honestly with 2 active models and zero batch discount` | Asserts DeepSeek has 2 active models with `supportsBatch: false` and `batchDiscount: 0`. |
| 3 | `models Together AI text batch discounts as unsupported (0%)` | Asserts Together AI serverless text models have `supportsBatch: false`, `batchDiscount: 0`, and `batchStacksWithCache: false`. |
| 4 | `enforces valid pricing, benchmark sources, and task qualification metadata on every entry` | Asserts positive token prices, valid `cacheReadPricePer1M` invariants, valid `BENCHMARK_SOURCES` references, and non-empty `taskTiers`. |

### 3. `src/lib/smoke.test.ts` (1 Test — App Identity Smoke Check)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `exposes the canonical product and company identity` | Verifies canonical `TokenTrim` and `Meterline` identity constants. |

### 4. `src/lib/workload-schema.test.ts` (4 Tests — Workload Form Zod Schema & Draft Sanitization)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `validates the example multi-line workload cleanly` | Asserts all 7 fields on the 3-line example workload pass `validateDraftWorkload`. |
| 2 | `reports inline field errors for invalid counts, percentages, and unknown model IDs` | Asserts per-field inline errors for unknown `modelId`, `0` monthly requests, empty token fields, and out-of-range `0–100%` shares. |
| 3 | `enforces the 20-line cap and strips any accidental PII from localStorage drafts` | Confirms `MAX_WORKLOAD_LINES = 20` enforcement and verifies `workloadDraftSchema` strips unexpected/PII properties while requiring `schemaVersion: 1`. |
| 4 | `rejects unknown keys on workloadLineSchema and refuses to coerce empty/null/boolean/array shares to 0` | Confirms `workloadLineSchema` (`z.strictObject`) rejects unexpected keys, rejects blank/null/boolean/array share inputs instead of coercing them to `0`, and produces unique IDs via `createBlankDraftLine()`. |

### 5. `src/lib/workload-draft-store.test.ts` (3 Tests — Local Draft Store & Hydration Sync)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `persists drafts round-trip to localStorage and returns stable SSR/client snapshots` | Verifies stable SSR snapshot (`INITIAL_DEFAULT_DRAFT`), client snapshot caching, round-trip persistence under `tokentrim.workload.draft.v1`, subscriber notification, and `resetWorkloadDraft()`. |
| 2 | `clears cachedDraft when the last subscriber unmounts so external localStorage edits are picked up on remount` | Verifies module-level `cachedDraft` resets when the final subscriber unsubscribes so subsequent mounts reflect external `localStorage` changes. |
| 3 | `preserves existing lines and strips PII when saving an oversized numeric field instead of resetting to INITIAL_DEFAULT_DRAFT` | Verifies per-line sanitization truncates oversized numeric strings (`> 200` chars) and strips PII without wiping sibling lines back to `INITIAL_DEFAULT_DRAFT`. |

### 6. `src/lib/intake/intake.test.ts` (7 Tests — Plain-English AI Intake Service & Guardrails)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `extracts valid multi-line workloads mapped to real catalog models and frames user input as untrusted data` | Verifies mocked `gemini-3.5-flash-lite` multi-line extraction mapped to `src/data/models.ts`, preserved `inferredFields`, and `<untrusted_workload_description>` prompt framing. |
| 2 | `rejects extra/unexpected keys on request or AI output and neutralizes delimiter-escape prompt injections` | Confirms `z.strictObject` rejects unexpected request/response keys (`INVALID_REQUEST` / `INVALID_AI_OUTPUT` with `fallbackToManual: true`) and neutralizes delimiter-escape injection attempts. |
| 3 | `rejects invented/unknown modelId, missing required fields, and workloads exceeding 20 lines` | Confirms uncataloged `modelId`s, omitted required fields, and `> 20` lines (`MAX_WORKLOAD_LINES`) are rejected cleanly with `INVALID_AI_OUTPUT` and `fallbackToManual: true`. |
| 4 | `falls back safely on malformed JSON, upstream errors, and timeouts without leaking secrets or stack traces` | Verifies graceful `fallbackToManual: true` for malformed JSON (`INVALID_AI_OUTPUT`), upstream failures (`UPSTREAM_ERROR`), and `TimeoutError` (`UPSTREAM_TIMEOUT`) without leaking keys or stack traces. |
| 5 | `falls back gracefully without calling Gemini when kill-switch is off/unset or GEMINI_API_KEY is missing` | Confirms unset/blank/non-`"true"` `AI_INTAKE_ENABLED` values fail closed (`AI_DISABLED`) and explicit `AI_INTAKE_ENABLED=true` with missing/blank `GEMINI_API_KEY` returns `AI_UNCONFIGURED` with `fallbackToManual: true` and zero Gemini calls. |
| 6 | `enforces 2,000-char input cap, 10/hr hashed-IP rate limit, $5/day microdollar cap, and global daily request cap` | Verifies `INPUT_TOO_LONG` (`> 2,000` chars), `10/hr/IP` HMAC-hashed-IP rate limiting (`RATE_LIMITED`), post-call microdollar reconciliation, `$5.00/day` (`5_000_000` microdollars) cap, and `500/day` request cap (`DAILY_CAP_REACHED`). |
| 7 | `rejects empty/rejected extractions and fabricated all-9-inferred fallback rows while allowing short grounded inputs` | Verifies `rejected: true`, `lines: []`, and all-9-fields-inferred `"Fallback workload"` responses return `INVALID_AI_OUTPUT` (`fallbackToManual: true`), while a short grounded input (`label` not inferred) succeeds. |

### 7. `src/app/api/intake/route.test.ts` (6 Tests — `POST /api/intake` Route Handler & Gemini Fetch Client)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `extracts validated workload lines via Gemini REST API with x-goog-api-key header` | Exercises `POST /api/intake` with mocked `fetch`, verifying `200`, `x-goog-api-key` header (not in URL), `responseMimeType: "application/json"`, `responseJsonSchema`, and `thinkingConfig: { thinkingLevel: "MINIMAL" }`. |
| 2 | `returns 400 on malformed JSON, >2000-char text, or >16KB UTF-8 body and 503 when kill-switch is off or blank` | Verifies HTTP `400` for malformed JSON (`INVALID_REQUEST`), `> 2,000` chars (`INPUT_TOO_LONG`), and multi-byte UTF-8 bodies `> 16,384` bytes (`INPUT_TOO_LONG`), plus `503` when `AI_INTAKE_ENABLED` is `"false"` or blank (`AI_DISABLED`) with zero `fetch` calls. |
| 3 | `returns 429 with Retry-After after 10 hourly requests per IP and 502 without leaking secrets on upstream failure` | Verifies HTTP `429` + `Retry-After` header on the 11th request from the same IP and HTTP `502` (`UPSTREAM_ERROR`) with zero leaked `GEMINI_API_KEY` on upstream 500 failure. |
| 4 | `returns 422 fallback on empty/rejected Gemini output or all-9-fields-inferred fallback rows` | Verifies HTTP `422` (`INVALID_AI_OUTPUT`, `fallbackToManual: true`) when Gemini returns `{ rejected: true, lines: [] }` or a fabricated all-9-fields-inferred `"Fallback workload"` row. |
| 5 | `fails closed with 503 when DATABASE_URL is missing in production and never falls back to in-memory counters` | Verifies `NODE_ENV=production` with missing `DATABASE_URL` returns HTTP `503` (`GUARD_UNAVAILABLE`, `fallbackToManual: true`) with zero Gemini calls. |
| 6 | `uses PostgresIntakeGuardStore when DATABASE_URL is configured and fails closed with 503 on DB error` | Verifies `POST /api/intake` routes through `PostgresIntakeGuardStore` when `DATABASE_URL` is configured, fails closed with `503` (`GUARD_UNAVAILABLE`) on DB failure, and never leaks credentials or calls Gemini. |

### 8. `src/lib/intake/client.test.ts` (3 Tests — Client-Side Intake State & HTTP Fallback Mapping)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `provides a non-empty sample description within the 2,000-character cap` | Verifies `SAMPLE_INTAKE_DESCRIPTION` fits within `INTAKE_MAX_INPUT_CHARS = 2000`. |
| 2 | `maps extracted workload lines to DraftWorkloadLine[] and tracks inferred fields per line` | Verifies `extractedLinesToDraftLines` produces stringified `DraftWorkloadLine` entries and per-line `inferredFields` without persisting raw prompts. |
| 3 | `handles 200 success and all fallback HTTP statuses (400, 422, 429 with Retry-After, 502, 503, 504) plus network errors` | Verifies `submitPlainEnglishIntake` parses `200` payloads, refuses empty `lines: []` without overwriting existing draft rows, and returns calm manual-form fallback guidance across `400`, `422`, `429` (including `Retry-After`), `502`, `503`, `504`, and network errors. |

### 9. `src/components/results/results-helpers.test.ts` (4 Tests — Results Formatting, Waterfall & CTA Helpers)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `builds a sequential 7-step waterfall without double-counting and handles $0 baseline safely` | Verifies the 7-step sequential waterfall (`Baseline → 5 Levers → Optimised Spend`), remaining-spend invariants, and `$0` baseline safety. |
| 2 | `flags qualifying upgrade alternatives when current model fails quality bar and none of topOptions isRecommended` | Verifies `hasQualifyingUpgradeAlternativesOnly` flags unqualified-model cases (e.g. `gpt-6-luna` under `must stay frontier`) and returns `false` when a recommendation exists. |
| 3 | `detects caching disclosure eligibility (including top-option caching like deepseek-flash) and formats CTA bands` | Verifies `shouldShowCachingAssumption` triggers when `topOptions` apply caching (e.g. `deepseek-flash`), checks `formatUsd`, and verifies all 3 `ctaTier` shell copy bands. |
| 4 | `does not trigger caching disclosure on a batch-only workload when repeatedPrefixShare is 0` | Verifies `shouldShowCachingAssumption` returns `false` on a batch-only workload (`repeatedPrefixShare: 0`, `deferrableShare: 50`) even though `topOptions` have `selfServeMonthlySpend < standardMonthlySpend`. |

### 10. `src/lib/intake/postgres-guard-store.test.ts` (5 Tests — Postgres Intake Guard Store & Scoped API Rate Limiter)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `enforces the 10/hr per-IP limit using atomic upserts and SHA-256 hashed IPs` | Verifies `hashVisitorIp` produces 64-char SHA-256 digests without raw IPs, enforces 10/hr per-IP caps via atomic `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` on `intake_rate_limits`, returns `retryAfterSeconds`, and resets on the next hourly window. |
| 2 | `enforces the 500/day request cap atomically without exceeding maxDailyRequests` | Runs concurrent `Promise.all` reservations near `DAILY_GLOBAL_REQUEST_CAP = 500` against `intake_daily_usage` and verifies exactly the remaining slots succeed while excess calls fail with `reason: "request_cap"`. |
| 3 | `enforces the $5/day USD budget cap and reconciles actual spend post-call` | Verifies worst-case reservation in USD, post-call `reconcileDailySpend` adjustment, and `reason: "spend_cap"` rejection once adding worst-case spend would exceed `$5.00/day`. |
| 4 | `fails closed on DB errors and malformed query results so Gemini is never called` | Verifies `PostgresIntakeGuardStore` rejects on SQL errors/malformed rows and `processWorkloadIntake` fails closed (`GUARD_UNAVAILABLE`, `fallbackToManual: true`) without leaking credentials or calling Gemini. |
| 5 | `supports scoped api_rate_limits for reports and leads` | Verifies `checkAndConsumeApiRateLimit` isolates `reports` and `leads` scopes in `api_rate_limits` and enforces per-scope limits. |

### 11. `src/lib/reports/repository.test.ts` (3 Tests — Server-Recomputed Audit Report Repository)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `recomputes savings deterministically server-side, ignores tampered client totals, and generates a high-entropy ID` | Verifies `createReportSnapshot` validates workload lines, ignores tampered client totals, recomputes savings via `calculateWorkloadCost`, generates a 22-char base64url ID, and writes only to `audit_reports` (zero `leads` references). |
| 2 | `rejects invalid workloads without touching Postgres` | Verifies `ReportValidationError` is thrown on invalid `modelId` before executing any SQL query. |
| 3 | `rejects malformed IDs in getReportSnapshot without querying Postgres, returns null when missing, and parses valid snapshots` | Verifies strict regex/length validation rejects invalid IDs without hitting Postgres, returns `null` on misses, and strips unexpected PII keys during snapshot parsing. |

### 12. `src/app/api/reports/route.test.ts` (4 Tests — `POST /api/reports` Route Handler)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `recomputes savings server-side, ignores tampered client totals, and returns 201 with shareUrl` | Exercises `POST /api/reports` with tampered totals, verifying HTTP `201`, server-computed `result_json`, and `shareUrl` built from `NEXT_PUBLIC_APP_URL`. |
| 2 | `returns 400 on invalid workload or non-JSON content type and 413 on >32KB UTF-8 payloads` | Verifies HTTP `400` (`INVALID_CONTENT_TYPE`, `INVALID_WORKLOAD`) and HTTP `413` (`PAYLOAD_TOO_LARGE`) on multi-byte UTF-8 payloads exceeding `32,768` bytes. |
| 3 | `enforces hourly IP rate limit (429) and fails closed (503) when DATABASE_URL is missing or DB errors` | Verifies HTTP `429` + `Retry-After` after 20 reports/hour/IP and HTTP `503` (`DATABASE_UNAVAILABLE`) when `DATABASE_URL` is missing or Neon queries fail, with zero leaked secrets. |
| 4 | `fails closed in production when NEXT_PUBLIC_APP_URL is unset and request host is untrusted` | Verifies `POST /api/reports` returns HTTP `503` before touching Postgres when `NODE_ENV=production`, `NEXT_PUBLIC_APP_URL` is unset, and `Host`/`X-Forwarded-Host` is non-loopback. |

### 13. `src/lib/email/report-email.test.ts` (2 Tests — Report Email HTML/Text Builder)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `HTML-escapes user-supplied name, company, and workload labels and sanitizes CRLF headers` | Verifies `buildReportEmail` escapes `<script>`, quotes, and ampersands in `name`, `company`, and workload `label`, strips CRLF from headers/subjects, includes `/r/[id]` URL and dollar figures, and generates a plain-text fallback. |
| 2 | `uses mobile-safe stacked layout, non-breaking button arrow, and consistent 2-decimal currency formatting` | Verifies fixed 2-decimal currency formatting (`$2,675.20/mo`, `$32,102.40/yr`), single-column stacked KPI/recommendation layout without `width: 33.33%` or `white-space: nowrap`, `@media only screen and (max-width: 600px)` rules, `overflow-wrap: anywhere`, and `View Full Interactive Report&nbsp;&rarr;`. |

### 14. `src/lib/email/resend-client.test.ts` (3 Tests — Resend Email Delivery Client)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `fails closed when EMAIL_DELIVERY_ENABLED is unset, blank, or false` | Verifies `isEmailDeliveryEnabled` returns `true` only for `"true"` and returns `{ sent: false, status: "skipped" }` without instantiating Resend otherwise. |
| 2 | `returns skipped when enabled but RESEND_API_KEY is missing` | Verifies missing/blank `RESEND_API_KEY` returns `{ sent: false, status: "skipped" }` safely. |
| 3 | `returns sent on success and failed without throwing on Resend error responses or network exceptions` | Verifies `sendReportEmail` passes `AbortSignal.timeout(8000)`, returns `sent` on success, and handles both `{ error }` payloads and thrown exceptions as `{ sent: false, status: "failed" }` without throwing. |

### 15. `src/app/api/leads/route.test.ts` (4 Tests — `POST /api/leads` Route Handler)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `creates snapshot, saves lead with server-computed savings, and emails via Resend on valid workload submit (201)` | Exercises `POST /api/leads` with a workload, verifying server-recomputed `audit_reports` row creation, `leads` persistence with server-computed `savings_band` and `monthly_savings_usd`, and Resend delivery (`emailStatus: "sent"`). |
| 2 | `reuses an existing report snapshot when reportId is provided and handles Resend failure gracefully` | Verifies `reportId` lookup reuses the existing `audit_reports` row without duplicating it, and Resend `403` failure still saves the lead with `email_status: "failed"` and returns `201` with `shareUrl`. |
| 3 | `silently short-circuits honeypot submissions without touching DB or Resend, and validates 400 / 413 / 429 / 503` | Verifies non-empty `website` honeypot returns HTTP `200` with zero DB/Resend calls, invalid email returns `400`, >32 KB UTF-8 body returns `413`, 6th submission/hr returns `429` + `Retry-After` without inserting `audit_reports` or calling Resend, and missing `DATABASE_URL` returns `503`. |
| 4 | `blocks Host / X-Forwarded-Host phishing injection in Resend emails and fails closed without canonical origin in production` | Verifies untrusted non-loopback `Host`/`X-Forwarded-Host` without `NEXT_PUBLIC_APP_URL` fails closed (`503`) before DB/Resend, and configured `NEXT_PUBLIC_APP_URL` (trailing slash stripped) prevents spoofed host injection in Resend emails. |

### 16. `src/lib/http/request.test.ts` (6 Tests — Share URL Origin & Metadata Base Validation)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `prefers NEXT_PUBLIC_APP_URL, strips trailing slashes and paths, and ignores untrusted request origins` | Verifies `NEXT_PUBLIC_APP_URL` overrides untrusted request origins and strips trailing slashes and paths cleanly. |
| 2 | `rejects non-http(s) and credential-bearing NEXT_PUBLIC_APP_URL values without falling back to requestUrl` | Verifies `javascript:`, `ftp:`, `ws:`, credential-bearing, and malformed `NEXT_PUBLIC_APP_URL` values throw `ShareUrlError` instead of falling back to untrusted request headers. |
| 3 | `falls back to trusted Vercel deployment host env vars when NEXT_PUBLIC_APP_URL is unset` | Verifies `VERCEL_PROJECT_PRODUCTION_URL` and `VERCEL_URL` take precedence over `requestUrl` when `NEXT_PUBLIC_APP_URL` is unset. |
| 4 | `fails closed in production for untrusted non-loopback request origins while allowing loopback` | Verifies non-loopback request origins fail closed with `ShareUrlError` in `NODE_ENV=production` while `localhost` loopback remains allowed. |
| 5 | `rejects non-http(s) request URLs in any environment` | Verifies non-`http:`/`https:` request URLs are rejected across all environments. |
| 6 | `uses NEXT_PUBLIC_APP_URL when valid, falls back to Vercel host, and never throws when unset or invalid` | Verifies `resolveMetadataBase` uses `NEXT_PUBLIC_APP_URL`, falls back to `VERCEL_PROJECT_PRODUCTION_URL`/`VERCEL_URL`, and returns `http://localhost:3000/` without throwing when unset or invalid. |

### 17. `src/app/robots.test.ts` (2 Tests — Crawler Rules & Sitemap Link)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `allows root crawling, disallows /r/ and /api/, and references sitemap.xml` | Verifies `robots()` allows `/` for `userAgent: "*"`, explicitly disallows `/r/` and `/api/`, and references `/sitemap.xml` via `resolveMetadataBase()`. |
| 2 | `uses protocol-less Vercel host vars and never throws when env vars are unset` | Verifies `VERCEL_PROJECT_PRODUCTION_URL` resolves with `https://` and unset env vars fall back safely without throwing. |

### 18. `src/app/sitemap.test.ts` (2 Tests — Public Sitemap)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `lists only the public landing page / and never exposes /r/ or /api/` | Verifies `sitemap()` returns only `/` and never includes `/r/` or `/api/` paths. |
| 2 | `resolves Vercel deployment hostnames cleanly and never throws when env vars are unset` | Verifies `VERCEL_PROJECT_PRODUCTION_URL` resolves with `https://` and unset env vars fall back cleanly during build/CI. |
