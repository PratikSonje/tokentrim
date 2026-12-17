# Ticket 02 — Day 2: Deterministic Cost Engine, Unit Tests & Persistent Input Form

**Status:** ready-for-human  
**Blocked by:** 01-day-1-scaffold-and-verified-catalog  
**Target Day:** Day 2

## Scope

1. Implement deterministic cost engine (`src/lib/cost-engine/`) following ADR-0002 & ADR-0005 (`Downgrade → Routing → Caching → Batch → Meterline 20%`, `ROUTING_SPLIT_BY_TASK`, deterministic escalation, current-model cost guard, quality warning, per-line 1-sentence reasons, Top-3 options, lever breakdown).
2. Write ≥ 6 unit tests proving zero double-counting, `must stay frontier` ($0 routing), `cheapest that works` ($0 routing, no unqualified `code generation` / `agentic/multi-step`), already-smallest under `good enough is fine` ($0 routing), non-negative savings, `< $50/mo`, `> $1,000/mo`, and unsupported cache/batch providers.
3. Build multi-line Workload Input Form with all 7 required fields and hydration-safe `localStorage` persistence (`schemaVersion`, zero lead PII).
4. Run lint, type-check, tests, commit Day 2 `BUILD_LOG.md`, and **HARD STOP**.
