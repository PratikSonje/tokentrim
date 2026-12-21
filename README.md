# TokenTrim by Meterline

**TokenTrim** is a deterministic LLM cost optimizer built for engineering leads and founders. Enter multi-line LLM workloads manually or via optional plain-English AI intake to audit monthly spend across **23 verified models from 6 providers** and **5 sequential, zero-double-counting optimization levers**, save immutable shareable `/r/[id]` audit snapshots, and optionally email reports via Resend.

---

## Live Demo

- **Production URL:** https://tokentrim-ruddy.vercel.app

---

## Screenshots

### 1. Hero & Plain-English AI Workload Intake
![Hero section and plain-English AI intake box](docs/screenshots/01-hero-plain-english-intake.png)

### 2. Multi-Line Workload Form (7 Required Fields)
![Multi-line workload form with 7 required fields](docs/screenshots/02-workload-line-form.png)

### 3. Headline KPIs & Sequential 5-Lever Waterfall
![Baseline, self-serve savings, Meterline 20% KPIs, and 5-lever waterfall chart](docs/screenshots/03-results-kpi-and-waterfall.png)

### 4. Per-Line Breakdown & Top 3 Benchmark-Backed Options
![Per-line model path, lever breakdown, and Top 3 model comparison cards](docs/screenshots/04-line-breakdown-top-options.png)

### 5. Honest Disclosures & Conditional Meterline CTA
![Audit assumptions, honest disclosures, and Meterline capacity CTA](docs/screenshots/05-disclosures-and-meterline-cta.png)

---

## What TokenTrim Does

1. **Multi-Line Workload Form ([`src/components/WorkloadForm.tsx`](src/components/WorkloadForm.tsx)):** Models up to 20 workload lines across 7 required fields (current provider/model, monthly requests, avg input/output tokens, task type, quality requirement, repeated prefix share, and 24h-deferrable traffic share) with `localStorage` draft persistence (`schemaVersion: 1`, no PII).
2. **Optional Plain-English AI Intake (`POST /api/intake`):** Uses `gemini-3.5-flash-lite` solely to parse free-text descriptions into schema-validated workload drafts with `"Inferred"` badges for human review before any cost math runs. Fails closed and falls back cleanly to the manual form when disabled or unavailable.
3. **Deterministic 5-Lever Cost Engine ([`src/lib/cost-engine/`](src/lib/cost-engine/index.ts)):** Computes baseline spend and applies optimization levers in strict sequential order—**Model Downgrade → Task Routing → Prompt Caching → Batch Pricing → Meterline 20% Committed Capacity**—so savings are never double-counted, separating self-serve API savings from Meterline committed capacity.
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

## Decisions (5 Key Trade-Offs)

1. **Next.js App Router + Tailwind CSS without a heavy UI kit (`docs/adr/0001-nextjs-vercel-stack.md`):**
   - *Trade-off:* Gave up prebuilt shadcn/ui component scaffolding in favor of Server Components and lean Tailwind primitives, keeping client JavaScript minimal for Mobile Lighthouse while retaining native Route Handlers and `next/og` (`ImageResponse`) for social preview cards.
2. **Strict Sequential 5-Lever Waterfall (`docs/adr/0002-lever-stacking-waterfall.md`):**
   - *Trade-off:* Chose **Model Downgrade → Task Routing → Prompt Caching → Batch Pricing → Meterline 20%** over independent per-lever percentages or flat routing splits. This requires modeling segment-specific caching and batch rules after routing (including `batchStacksWithCache: false` on Mistral), but guarantees `Baseline Spend - Σ(Lever Savings) = Optimised Spend` with zero double-counting.
3. **Free-Tier `gemini-3.5-flash-lite` + Atomic Postgres Budget Guard (`docs/adr/0003-zero-cost-gemini-intake-and-spend-cap.md`):**
   - *Trade-off:* Avoided paid OpenAI/Redis dependencies so the entire stack runs at `$0/month`, accepting Google AI Studio Free Tier terms (surfaced via a visible no-PII warning under the intake textarea) and backing the `$5.00/day` + `500/day` caps with atomic Postgres upserts so serverless cold starts cannot bypass spend limits.
4. **Zero-PII `audit_reports` Isolation + Server Recomputation (`docs/adr/0004-privacy-stripped-report-snapshots.md`):**
   - *Trade-off:* Instead of storing leads and workloads in one table or trusting browser-submitted totals, `POST /api/reports` and `POST /api/leads` recompute every dollar figure server-side and separate `audit_reports` from `leads` with a foreign key—adding a small server compute step in exchange for leak-proof `/r/[id]` sharing.
5. **Per-Task Qualification Matrix & Deterministic Escalation (`docs/adr/0005-per-task-model-qualification-and-escalation.md`):**
   - *Trade-off:* Rather than assuming every small model handles every task, each catalog entry declares `taskTiers` per task type, disqualifies weak edge models from `code generation` / `agentic/multi-step`, escalates `smallest → mid-tier → flagship` when needed, and surfaces honest quality warnings instead of claiming unsafe savings.

---

## Architecture & Guardrails

- **Deterministic Server-Recomputed Math:** LLMs never touch pricing or calculations. Both `POST /api/reports` and `POST /api/leads` re-validate workload inputs and recompute `WorkloadCostResult` on the server from verified catalog data (`src/data/models.ts`).
- **Zero PII in `audit_reports`:** Public `/r/[id]` snapshots read strictly from `audit_reports` (`workload_json` and `result_json` only). Lead emails, names, and companies live exclusively in the separate `leads` table and are never rendered on `/r/[id]`.
- **Fail-Closed Toggles & DB Checks:**
  - `AI_INTAKE_ENABLED` defaults to off unless explicitly set to `"true"`; production `/api/intake` fails closed (`503`) if `DATABASE_URL` is missing rather than falling back to in-memory counters.
  - `EMAIL_DELIVERY_ENABLED` defaults to off (`"skipped"`) unless explicitly set to `"true"` with a valid `RESEND_API_KEY`.
  - Canonical origin resolution (`resolveShareOrigin` and `resolveMetadataBase`) prefers `NEXT_PUBLIC_APP_URL`, falls back to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`, and refuses untrusted non-loopback `Host`/`X-Forwarded-Host` headers in production when unconfigured.
- **Atomic Postgres Rate Limiting & Spend Cap:**
  - Scoped fixed-window rate limits (`api_rate_limits` and `intake_rate_limits`) use HMAC-SHA-256 hashed IPs (`IP_HASH_SECRET`, deterministic SHA-256 fallback) and atomic SQL `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` counters (`10/hr` intake, `20/hr` reports, `5/hr` leads).
  - Daily AI intake enforces atomic pre-call budget reservation (`intake_daily_usage`) capped at **$5.00/day** and **500 requests/day**.
- **HTML-Escaped Emails, SEO & Security Headers:**
  - `buildReportEmail` HTML-escapes all user-supplied fields (`name`, `company`, workload labels) and strips CRLF characters from headers/subjects.
  - `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, and `Cache-Control: no-store` on `/api/:path*`.
  - `sitemap.ts` exposes only `/`, `robots.ts` disallows `/r/` and `/api/`, and `opengraph-image.tsx` renders the root `1200x630` PNG card locally with zero external network fetches.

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

### Engineering & Technical Docs
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System diagram, data flow, stack rationale, `$5/day` guardrails, and `10k/day` scaling plan
- [BUILD_LOG.md](./BUILD_LOG.md) — Daily engineering build log
- [DEVLOG.md](./DEVLOG.md) — Commit-anchored engineering changelog across Days 1–5
- [RETRO.md](./RETRO.md) — Five-question build retrospective and self-ratings
- [TESTS.md](./TESTS.md) — Full inventory of automated Vitest unit and route tests
- [PRICING_SOURCES.md](./PRICING_SOURCES.md) — Verified per-token, caching, and batch pricing sources across all 6 providers
- [MODEL_TIERS.md](./MODEL_TIERS.md) — Task-level quality tier qualifications and benchmark citations
- [PROMPTS.md](./PROMPTS.md) — Plain-English intake prompts, strict JSON/Zod schemas, and guardrail test cases
- [GLOSSARY.md](./GLOSSARY.md) — Canonical product and domain terminology

### Product & Go-To-Market Docs
- [GTM.md](./GTM.md) — Go-to-market plan for Seed–Series B engineering teams
- [UNIT_ECONOMICS.md](./UNIT_ECONOMICS.md) — Unit economics, CAC, and `$1M ARR` path
- [CUSTOMER_CONVERSATIONS.md](./CUSTOMER_CONVERSATIONS.md) — Customer discovery interviews and product changes
- [LANDING_COPY.md](./LANDING_COPY.md) — Hero copy, mocked social proof, and 5-question FAQ
- [METRICS.md](./METRICS.md) — North Star metric, instrumentation plan, and 30-day pivot threshold
