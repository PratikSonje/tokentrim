# TokenTrim (by Meterline) — Engineering & Product Specification

## 1. Overview

**TokenTrim** is a free, zero-login LLM cost optimization calculator built for **Meterline**. Engineers and founders describe their LLM workloads in plain English or a multi-line structured form, review inferred inputs, inspect a deterministic 5-lever cost breakdown, and optionally save/email or publicly share a privacy-stripped report (`/r/[id]`) with a dynamic Open Graph card.

## 2. Core Architecture & Stack

- **Framework**: Next.js `16.5.2` (App Router, strict TypeScript)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss`), minimal headless primitives only where accessibility requires
- **Testing & Lint**: Vitest + ESLint + TypeScript (`tsc --noEmit`), enforced in `.github/workflows/ci.yml`
- **Database**: Neon Serverless Postgres (`@neondatabase/serverless`) — Free tier
- **Transactional Email**: Resend (`resend`) — Free tier
- **Intake LLM (Only AI Feature)**: Google Gemini API Free Tier (Flash-Lite via Google AI Studio), structured JSON output + Zod validation
- **Hosting**: Vercel Hobby

## 3. Domain & Cost Engine Rules

See `GLOSSARY.md` and `docs/adr/0001`–`0005` for settled architectural decisions:

1. **Multi-Line Workload Form (7 Fields per Line)**:
   - Current provider & model (≥ 6 providers: OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Together AI; ≥ 18 distinct verified models across `flagship`, `mid-tier`, `smallest` tiers; DeepSeek's retired models documented honestly)
   - Monthly requests, avg input tokens, avg output tokens
   - Task type (`chat`, `classification/extraction`, `summarisation`, `code generation`, `RAG/Q&A`, `agentic/multi-step`)
   - Quality requirement (`must stay frontier`, `good enough is fine`, `cheapest that works`)
   - Repeated prefix share (`0–100%`) and 24h-deferrable share (`0–100%`)
   - Client-side `localStorage` draft persistence (`schemaVersion`, hydrated after mount, zero lead PII)

2. **Sequential 5-Lever Waterfall (Zero Double-Counting)**:
   - Order: `Model Downgrade → Routing → Prompt Caching → Batch Pricing → Meterline Committed Capacity (20% off)`
   - Invariant: `Baseline Spend - Σ(Lever Savings) = Optimised Spend`
   - Quality-tier rules: global cheapest qualifying model in Step 1 (Model Downgrade, cross-provider flagged when switching providers), `ROUTING_SPLIT_BY_TASK` in Step 2 for `good enough is fine` (`0%` for `must stay frontier` and `cheapest that works`) with same-provider preference and cross-provider fallback flag, deterministic escalation (`smallest → mid-tier → flagship`), current-model cost guard & quality warning for unqualified or below-frontier current models, and router-overhead disclosure.

3. **Plain-English Intake & Guardrails**:
   - `2,000`-char input cap, tight output/thinking budget, explicit timeout, Zod schema validation, `"Inferred"` badges + human review before calculation, and full manual-form fallback.
   - Atomic Postgres `daily_llm_spend` reservation (`5_000_000` microdollars = `$5.00/day` + global daily request cap) and hashed-IP rate limiting (`10/hr/IP` intake & leads, `~20/hr/IP` anonymous snapshots).
   - Visible privacy note beneath intake box regarding Gemini Free Tier prompt usage.

4. **Results, Lead Capture & Public Shareable URL (`/r/[id]`)**:
   - Headline totals, per-line breakdown + 1-sentence reason, Top-3 model comparisons synced to `src/data/models.ts` / `MODEL_TIERS.md`, lever chart, router-overhead & cross-provider disclosures, and separate display of **"Self-serve API savings"** vs **"+ Meterline 20%"**.
   - Conditional CTAs (`> $1,000/mo` Meterline call, `< $50/mo` honest price-drop alert, `$50–$1,000/mo` standard save/share), with lead capture (`email` plus optional `company_name`, `role`, `monthly_spend_band`) gated strictly after results render.
   - Strict `reports` vs `leads` table separation, 10-char URL-safe `nanoid`, server-recomputed snapshots (max 20 lines, `pricing_checked_date`), idempotent `report_id` reuse, raw plain-English intake text stripped from `/r/[id]`, `robots: noindex` on `/r/[id]`, and dynamic `next/og` `og:image` + Twitter/X card meta tags.

## 4. 5-Day Execution Gates

Build strictly day-by-day per [master_project_brief.md](./master_project_brief.md) and the Day 1–5 tickets under `docs/tickets/` (`01-day-1-scaffold-and-verified-catalog.md` through `05-day-5-polish-business-docs-and-audit.md`).

## 5. Verification & Deliverables

- **Mobile Lighthouse Targets (Deployed URL):** Performance ≥ 85, Accessibility ≥ 90, Best Practices ≥ 90.
- **Automated Tests (≥ 8 total):** ≥ 5 on deterministic Cost Engine (including explicit proof of zero double-counting) + ≥ 2 on LLM intake schema validation & fallback.
- **Git & CI Discipline:** Public GitHub repository, `.github/workflows/ci.yml` passing lint + type-check + tests on `main`, and Conventional Commits across ≥ 5 distinct calendar days.
- **14 Required Root Deliverables:**
  - Engineering (9): `README.md`, `ARCHITECTURE.md`, `BUILD_LOG.md` (all 6 days), `RETRO.md` (5 answers, 150–400 words each), `TESTS.md`, `.github/workflows/ci.yml`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`.
  - Entrepreneurial (5): `GTM.md`, `UNIT_ECONOMICS.md`, `CUSTOMER_CONVERSATIONS.md` (3 real calls), `LANDING_COPY.md`, `METRICS.md`.

