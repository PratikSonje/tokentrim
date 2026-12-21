# Landing Copy & FAQ (`LANDING_COPY.md`)

## Hero Copy (Live in `src/app/page.tsx`)

- **Eyebrow:** `TokenTrim by Meterline`
- **Hero Headline (9 words, `<= 10` limit):**
  > **Audit your LLM workload across 5 deterministic savings levers.**
- **Subheadline (24 words, `<= 25` limit):**
  > Enter one or more Workload Lines below across 23 verified models from 6 providers. All calculations run deterministically in sequential waterfall order with zero double-counting.

---

## Primary & Conditional CTAs (Live in `WorkloadForm.tsx` & `ResultsCtaShell.tsx`)

- **Primary Form Action:** `Calculate deterministic savings`
- **Optional AI Intake Action:** `Parse workload` *(with `Try sample description` helper)*
- **Results Actions (Conditional on Savings Band):**
  - **`> $1,000/month` (`meterline-call`):** `Book Meterline savings call & email report` + `Copy shareable report link`
  - **`$50–$1,000/month` (`standard`):** `Save & email my report` + `Copy shareable report link`
  - **`< $50/month` (`price-drop-alert`):** `Tell me when prices drop for my stack` + `Copy shareable report link`

---

## [MOCKED SOCIAL PROOF]

> **Note:** The testimonials and aggregate benchmark stats below are **explicitly mocked** for landing-page layout validation and are not yet displayed on `/` until verified customer quotes are approved for public attribution.

- *"We caught $1,840/month in uncached system-prompt spend and non-batch nightly jobs in under three minutes—and our CFO trusted the report because every formula was deterministic."* — **Engineering Lead, Seed-stage SaaS (Mocked)**
- *"Separating self-serve API switches from Meterline's 20% capacity layer gave our team immediate Monday-morning wins before we ever got on a call."* — **Staff ML Engineer, Series A Legal-Tech (Mocked)**
- **Mocked Benchmark Snapshot:** `23` verified models · `6` providers · `0` login walls · `100%` deterministic math.

---

## Frequently Asked Questions (5 Questions)

### 1. Is my data stored?
Your workload draft auto-saves locally in your browser's `localStorage` (`tokentrim.workload.draft.v1`) with zero personal information. If you use the optional plain-English intake (`POST /api/intake`), your text is sent only to Google Gemini (`gemini-3.5-flash-lite`) to pre-fill form fields and is never written to `localStorage` or Postgres—a visible privacy notice warns not to paste confidential data or PII because Google AI Studio Free Tier prompts may be used to improve Google products. When you click **Copy shareable report link** (`POST /api/reports`), only your anonymized workload volumes and calculated cost breakdown are stored in `audit_reports`. Your email, name, and company are stored only if you explicitly submit the lead form (`POST /api/leads`), in a separate `leads` table that is never exposed on public `/r/[id]` pages.

### 2. How accurate is this?
Every dollar calculation is **100% deterministic TypeScript** grounded in official provider pricing pages checked on **`2026-12-17`** (documented in `PRICING_SOURCES.md`) and benchmark-backed task qualifications (`MODEL_TIERS.md`). Levers run sequentially (**Model Downgrade → Task Routing → Prompt Caching → Batch Pricing → Meterline 20% Committed Capacity**) so savings are never double-counted. TokenTrim surfaces explicit assumptions in the UI: prompt caching assumes a steady-state **95% cache-hit / 5% cache-write** ratio when monthly requests `>= 2`; routing assumes lightweight rule/metadata triage (`0%` routing for `must stay frontier` and `cheapest that works`); Mistral batch discounts do not stack with caching; DeepSeek and Together AI text models show `0%` batch API discounts honestly; and Meterline's 20% capacity discount is separated cleanly from self-serve API savings.

### 3. Do I need to create an account or connect my LLM API keys?
No. TokenTrim requires zero login, zero credit card, and zero provider API keys. You can enter volumes manually or use the optional plain-English parser, inspect every number, and run your audit immediately.

### 4. Why does TokenTrim separate "Self-Serve API Savings" from "+ Meterline 20%"?
Engineering teams want to see what they can save immediately by changing models, caching prefixes, or using batch APIs on their own—without inflating numbers with vendor discounts. Showing self-serve API savings separately from Meterline's 20% committed-capacity layer keeps the audit honest and verifiable.

### 5. What happens if the plain-English AI parser is turned off or hits its daily limit?
TokenTrim is built to work cleanly with AI turned completely off. If `AI_INTAKE_ENABLED` is disabled, rate-limited (`10/hr/IP`), at its `$5.00/day` / `500/day` cap, or times out, the form shows a calm fallback notice, keeps your existing draft rows untouched, and lets you use the structured manual form with full deterministic accuracy.
