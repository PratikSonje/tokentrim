# Product Metrics & Instrumentation Plan (`METRICS.md`)

## North Star Metric (Not DAU)

**Weekly Qualified Savings Audits Captured (`> $1,000/mo` total savings with a saved `/r/[id]` snapshot or lead email).**

- **Why not DAU:** An LLM cost optimizer is an episodic, event-driven workflow—engineering leads run audits after an invoice spike, before a major feature launch, or during quarterly margin reviews, not every morning. Optimizing for DAU would encourage noisy gimmicks instead of trustworthy, high-intent conversions.
- **Why this North Star works:** It directly measures both **real engineering value delivered** (substantive `> $1,000/mo` optimization opportunities found) and **Meterline pipeline readiness** (users trusted the deterministic math enough to persist or share the `/r/[id]` report).

---

## 3 Input Metrics Driving the North Star

1. **Audit Completion Rate (`Calculated Audits / Unique Landing Visitors`):**
   - Tracks whether the plain-English intake (`POST /api/intake`) and 7-field form (`WorkloadForm`) get visitors to a deterministic `ResultsDashboard` without abandoning. Target: **≥ 25%**.
2. **High-Savings Qualification Rate (`Audits with > $1,000/mo Savings / Total Completed Audits`):**
   - Measures audience quality (Seed–Series B teams with meaningful API spend rather than hobbyists). Target: **≥ 30%**.
3. **Post-Result Save & Share Conversion (`(Saved audit_reports + Submitted leads) / Completed Audits`):**
   - Tracks trust in the breakdown and drives the `/r/[id]` Slack/email viral loop. Target: **≥ 20%** overall (`≥ 35%` in the `> $1,000/mo` band).

---

## What to Instrument First (Grounded in Real Schema)

TokenTrim already captures core conversion state in Neon Postgres without third-party tracking bloat:

- **`audit_reports` (`db/schema.sql`):** Query `COUNT(*)`, `created_at` (weekly cohorts), and `result_json->>'ctaTier'` / `(result_json->>'totalSavings')::numeric` to measure total saved snapshots by savings band (`meterline-call`, `standard`, `price-drop-alert`).
- **`leads` (`db/schema.sql`):** Query `savings_band`, `monthly_savings_usd`, `email_status`, and `created_at` joined to `audit_reports` to measure lead capture rate, high-savings pipeline volume, and Resend delivery reliability.
- **Next Lightweight Client Event Counters (Phase 2):** Add privacy-free, cookie-less event counters (no raw prompts or PII) for `intake_parse_clicked`, `intake_fallback_triggered`, `calculate_clicked`, and `share_link_copied` so we can observe drop-off between landing and `POST /api/reports`.

---

## 30-Day Pivot Threshold

After **30 days** (minimum **300** unique visitors and **75** completed audits):

- **If `< 10%` of `> $1,000/mo` audits convert to a saved report or lead email:** Rework the results hierarchy to make self-serve vs. Meterline savings clearer, or ship **Usage CSV Import** (OpenAI/Anthropic billing export) so engineers do not have to estimate token averages manually.
- **If `< 15%` of visitors complete an audit:** Shorten initial onboarding friction with one-click preset stack templates (*Support Bot*, *RAG Pipeline*, *Coding Agent*) directly above the manual form.
