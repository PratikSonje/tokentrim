# Automated Test Suite (`TESTS.md`)

TokenTrim uses **Vitest** (`vitest run`) for fast, deterministic unit and catalog integrity tests.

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

## Test Inventory (15 Tests Across 4 Files)

### 1. `src/lib/cost-engine/cost-engine.test.ts` (7 Tests — Deterministic 5-Lever Cost Engine)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `applies the 5-lever sequential waterfall without double-counting and separates self-serve vs Meterline totals` | Verifies exact sequential math (`Model Downgrade → Routing → Prompt Caching → Batch Pricing → Meterline 20%`) on a `gpt-6.3-astra` chat workload under `good enough is fine`, asserting `Baseline Spend - Σ(Lever Savings) = Optimised Spend`, separate `selfServeSavings` / `selfServeOptimisedSpend` vs `meterlineCommitted`, `> $1,000/mo` `meterline-call` CTA tier, and `routerOverheadDisclosure`. |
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

### 4. `src/lib/workload-schema.test.ts` (3 Tests — Workload Form Zod Schema & Draft Sanitization)

| # | Test Case | What It Covers |
| :-: | :--- | :--- |
| 1 | `validates the example multi-line workload cleanly` | Asserts all 7 fields on the 3-line example workload pass `validateDraftWorkload`. |
| 2 | `reports inline field errors for invalid counts, percentages, and unknown model IDs` | Asserts per-field inline errors for unknown `modelId`, `0` monthly requests, empty token fields, and out-of-range `0–100%` shares. |
| 3 | `enforces the 20-line cap and strips any accidental PII from localStorage drafts` | Confirms `MAX_WORKLOAD_LINES = 20` enforcement and verifies `workloadDraftSchema` strips unexpected/PII properties while requiring `schemaVersion: 1`. |
