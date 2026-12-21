# TokenTrim by Meterline

**TokenTrim** is a deterministic LLM cost optimizer built for engineering leads and founders. Enter multi-line LLM workloads manually or via optional plain-English AI intake to audit monthly spend across **23 verified models from 6 providers** and **5 sequential, zero-double-counting optimization levers**, save immutable shareable `/r/[id]` audit snapshots, and optionally email reports via Resend.

---

## Live Demo

- **Production URL:** *Pending deployment (Vercel deployment planned in Day 5 Step 5)*

---

## What TokenTrim Does

1. **Multi-Line Workload Form (`src/components/WorkloadForm.tsx`):** Models up to 20 workload lines across 7 required fields (current provider/model, monthly requests, avg input/output tokens, task type, quality requirement, repeated prefix share, and 24h-deferrable traffic share) with `localStorage` draft persistence (`schemaVersion: 1`, no PII).
2. **Optional Plain-English AI Intake (`POST /api/intake`):** Uses `gemini-3.5-flash-lite` solely to parse free-text descriptions into schema-validated workload drafts with `"Inferred"` badges for human review before any cost math runs. Fails closed and falls back cleanly to the manual form when disabled or unavailable.
3. **Deterministic 5-Lever Cost Engine (`src/lib/cost-engine/`):** Computes baseline spend and applies optimization levers in strict sequential order—**Model Downgrade → Task Routing → Prompt Caching → Batch Pricing → Meterline 20% Committed Capacity**—so savings are never double-counted, separating self-serve API savings from Meterline committed capacity.
4. **Immutable Shareable Snapshots (`POST /api/reports`, `/r/[id]`):** Recomputes results server-side (ignoring any client-supplied totals) and stores zero-PII snapshots in Neon Postgres under a 128-bit random URL ID (`robots: noindex, nofollow`, disallowed in `robots.txt`).
5. **Lead Capture & Transactional Email (`POST /api/leads`):** Captures optional lead contact details only after results are shown, persists leads separately from `audit_reports`, and sends a mobile-safe HTML + plain-text audit summary via Resend.

---

## Tech Stack

- **Framework:** `Next.js 16.5.2` (App Router) & `React 19`
- **Language & Validation:** `TypeScript 5.9`, `Zod 4`
- **Styling:** `Tailwind CSS 4`
- **Database:** `Neon Postgres` (`@neondatabase/serverless`)
- **AI Intake:** `Gemini 3.5 Flash-Lite` (`generativelanguage.googleapis.com` REST API)
- **Email:** `Resend`
- **Testing & CI:** `Vitest 5`, `ESLint`, GitHub Actions (`.github/workflows/ci.yml`)

---

## Architecture & Guardrails

- **Deterministic Server-Recomputed Math:** LLMs never touch pricing or calculations. Both `POST /api/reports` and `POST /api/leads` re-validate workload inputs and recompute `WorkloadCostResult` on the server from verified catalog data (`src/data/models.ts`).
- **Zero PII in `audit_reports`:** Public `/r/[id]` snapshots read strictly from `audit_reports` (`workload_json` and `result_json` only). Lead emails, names, and companies live exclusively in the separate `leads` table and are never rendered on `/r/[id]`.
- **Fail-Closed Toggles & DB Checks:**
  - `AI_INTAKE_ENABLED` defaults to off unless explicitly set to `"true"`; production `/api/intake` fails closed (`503`) if `DATABASE_URL` is missing rather than falling back to in-memory counters.
  - `EMAIL_DELIVERY_ENABLED` defaults to off (`"skipped"`) unless explicitly set to `"true"` with a valid `RESEND_API_KEY`.
  - Canonical origin resolution (`resolveShareOrigin`) refuses untrusted non-loopback `Host`/`X-Forwarded-Host` headers in production when `NEXT_PUBLIC_APP_URL` is unset.
- **Atomic Postgres Rate Limiting & Spend Cap:**
  - Scoped fixed-window rate limits (`api_rate_limits` and `intake_rate_limits`) use HMAC-SHA-256 hashed IPs (`IP_HASH_SECRET`) and atomic SQL `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` counters (`10/hr` intake, `20/hr` reports, `5/hr` leads).
  - Daily AI intake enforces atomic pre-call budget reservation (`intake_daily_usage`) capped at **$5.00/day** and **500 requests/day**.
- **HTML-Escaped Emails & HTTP Security Headers:**
  - `buildReportEmail` HTML-escapes all user-supplied fields (`name`, `company`, workload labels) and strips CRLF characters from headers/subjects.
  - `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, and `Cache-Control: no-store` on `/api/:path*`.

---

## Local Setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`):

   ```bash
   cp .env.example .env.local
   ```

   Key variables in `.env.example`:
   - `DATABASE_URL` / `DIRECT_URL` — Neon Serverless Postgres connection strings
   - `AI_INTAKE_ENABLED` / `GEMINI_API_KEY` — Server-side Gemini intake toggle (`true` to enable) and API key
   - `EMAIL_DELIVERY_ENABLED` / `RESEND_API_KEY` / `RESEND_FROM_EMAIL` — Resend transactional email toggle and credentials
   - `NEXT_PUBLIC_APP_URL` — Canonical public origin used for shareable `/r/[id]` URLs and `metadataBase`
   - `IP_HASH_SECRET` — Secret salt for HMAC-SHA-256 visitor IP hashing in rate-limit tables

3. **Run database migrations:**

   ```bash
   npm run db:migrate
   ```

4. **Start the development server:**

   ```bash
   npm run dev
   ```

---

## Verification Commands

```bash
npm run lint
npm run type-check
npm test
npm run build
```

---

## Documentation

- [PRICING_SOURCES.md](./PRICING_SOURCES.md) — Verified per-token, caching, and batch pricing sources across all 6 providers
- [MODEL_TIERS.md](./MODEL_TIERS.md) — Task-level quality tier qualifications and benchmark citations
- [PROMPTS.md](./PROMPTS.md) — Plain-English intake prompts, strict JSON/Zod schemas, and guardrail test cases
- [TESTS.md](./TESTS.md) — Full inventory of automated Vitest unit and route tests
- [BUILD_LOG.md](./BUILD_LOG.md) — Daily engineering build log
