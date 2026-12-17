# Ticket 03 — Day 3: Plain-English AI Intake, Guardrails & Results Dashboard

**Status:** ready-for-human  
**Blocked by:** 02-day-2-cost-engine-and-form  
**Target Day:** Day 3

## Scope

1. Build server-side Gemini Free Tier intake endpoint with structured JSON output, Zod validation, `2,000`-char cap, timeout, atomic Postgres `$5.00/day` microdollar + global RPD cap, and Postgres hashed-IP rate limiting.
2. Build review/edit UI with `"Inferred"` badges, Gemini Free Tier privacy disclosure beneath input box, and graceful fallback to manual form.
3. Write ≥ 3 tests for schema validation & fallback behavior; document prompts and failing inputs in `PROMPTS.md`.
4. Build Results Dashboard (headline numbers, per-line breakdown, Top-3 comparisons, lever chart, router-overhead & cross-provider disclosures, conditional CTAs for `> $1,000/mo`, `$50–$1,000/mo`, `< $50/mo`).
5. Verify AI ON and AI OFF locally, green CI, Day 3 `BUILD_LOG.md`, and **HARD STOP**.
