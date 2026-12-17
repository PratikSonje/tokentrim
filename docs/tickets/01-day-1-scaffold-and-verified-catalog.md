# Ticket 01 — Day 1: Discovery, Verified Data, Scaffold & CI

**Status:** ready-for-agent  
**Target Day:** Day 1

## Scope

1. Save planning artifacts (`AGENTS.md`, `GLOSSARY.md`, `docs/agents/`, `docs/adr/`, `docs/spec.md`, `docs/tickets/`) and ensure `docs/*.pdf` is in `.gitignore`.
2. Scaffold Next.js `16.5.2` (App Router, strict TypeScript), Tailwind CSS v4 (`@tailwindcss/postcss`), ESLint, Vitest (`5.1.x` or `4.1.x`), `.env.example` (zero secrets), `.github/workflows/ci.yml` (lint + type-check + test on `main`), and a minimal smoke test.
3. Verify live official pricing, cache/batch/off-peak mechanics, public benchmarks, and Gemini AI Studio Free Tier limits across all 6 providers (≥ 18 real models; honest DeepSeek 2-model lineup) and present findings to human for sign-off.
4. After sign-off, write `PRICING_SOURCES.md`, `MODEL_TIERS.md`, and `src/data/models.ts`.
5. Push to public GitHub `main`, verify green CI checks, ask human for real Day 1 hours/learnings/blockers, commit `BUILD_LOG.md`, and **HARD STOP**.

## Out of Scope (Do Not Build on Day 1)

- Day 2 cost-engine math or workload input form
- Day 3 intake endpoint, rate limiting, or results dashboard
- Day 4 database schema, Resend integration, or `/r/[id]`
- `GTM.md` or `UNIT_ECONOMICS.md`
