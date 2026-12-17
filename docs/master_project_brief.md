# Master Project Brief: Meterline — LLM Cost Optimizer (5-Day Build Plan)

> **Instructions for AI Agent (`/grill-with-docs`, `/to-spec`, `/to-tickets`, `/implement`):**
> 1. **Zero Omissions:** Every item under **Compulsory Rules**, **MVP Features**, and **Deliverables** is non-negotiable. The first review pass is automated—missing a single file, filename, test threshold, or Git rule causes **automatic rejection** before a human sees the repo.
> 2. **NEVER One-Shot This Repo:** Strictly obey the **5-Day Execution Gates & Hard STOP Protocol** at the bottom of this file. Stop work at the end of the active day's gate and wait for the human developer to start the next real calendar day.
> 3. **Zero Hallucinated Prices or Benchmarks:** Reviewers explicitly **spot-check** every model price and benchmark citation. NEVER guess token prices, cache rates, batch discounts, or benchmark URLs from memory. Verify every number against official live pages and record the URL + check date.
> 4. **NEVER Fabricate Human Artifacts:** Do NOT invent fake customer interviews (`CUSTOMER_CONVERSATIONS.md`), fake daily hours (`BUILD_LOG.md`), or fake bugs/reflections (`RETRO.md`). Prompt the human for real inputs.
> 5. **Human Ownership of Business Docs:** Do NOT auto-generate `GTM.md` or `UNIT_ECONOMICS.md` without grilling the human first—final interviews explicitly require defending a decision from `UNIT_ECONOMICS.md` or `GTM.md` alongside the code walkthrough.
> 6. **Sync Docs:** Keep `GLOSSARY.md` and `docs/adr/` (created by `/grill-with-docs`) aligned with `ARCHITECTURE.md`, `MODEL_TIERS.md`, and `PRICING_SOURCES.md`.

---

## 1. Context, Hiring Process & Product Mission

- **Hiring Context:** Web Development Intern Take-Home Assignment (Round 1 of 3).
  1. **Round 1 (This Build):** 6-day take-home window (executed on a tight **5-day build schedule** with Day 6 reserved as a QA/buffer day). Automated AI first pass, then human review.
  2. **Round 2:** Shorter 2–3 day build sent within 3 working days of Round 1 deadline to shortlisted candidates.
  3. **Interviews:** 1–2 conversations covering a code walkthrough (both rounds) AND a deep dive into one decision from `UNIT_ECONOMICS.md` or `GTM.md`.
- **Deadline:** Release date + 6 days, **11:59 PM IST**. Late submissions are not reviewed.
- **Code Ownership:** You retain full ownership of your code and may use it in your portfolio.
- **Fictional Company:** **Meterline** — sells committed-use LLM API capacity at a discount and operates a routing gateway that sends each API request to the cheapest model capable of handling it.
- **The Problem:** Most teams pick one frontier model at launch and send every request (even simple classification/extraction) to it without prompt caching or batch pricing. Their API bill grows every month, and nobody has time to figure out cheaper alternatives.
- **The Goal:** Build a free, Product-Hunt-ready web app that genuinely helps any engineer or founder optimize their LLM bill—and doubles as a **lead-generation engine** for Meterline.
- **Product Naming:** Inventing a strong product name is part of the test. *(Open decision for `/grill-with-docs`.)*

### Required End-to-End User Journey
1. Visitor arrives cold from X/Twitter, a newsletter, or Hacker News. **No login required.**
2. Visitor describes their LLM workload (via plain English or manual structured form).
3. Visitor gets an instant cost breakdown: current monthly spend, cheaper models meeting quality needs, missed pricing levers, and total potential monthly + annual savings.
4. **Only after seeing results**, visitor can enter their email to save/receive the report; high-savings users are offered a call with Meterline.
5. Saved report gets a **unique public shareable URL** with a dynamically generated Open Graph preview image (the growth loop).

---

## 2. The 6 Compulsory MVP Features (All Required)

### Feature 1: Multi-Line Workload Input Form
- **Provider & Model Coverage (as of submission week):**
  - At least **6 providers**:
    1. OpenAI
    2. Anthropic
    3. Google (Gemini)
    4. Mistral
    5. DeepSeek
    6. At least 1 open-weight model served by a hosted provider (e.g., Llama on Groq or Together)
  - Within **every provider**, include at least **3 tiers**: **Flagship**, **Mid-tier**, and **Smallest** (minimum 18 models total).
- **Multi-Line Workloads:** Support multiple lines per workload (e.g., Line 1: "Chat assistant on Model A" + Line 2: "Nightly summarisation on Model B").
- **Required Fields per Line (All 7):**
  1. Current provider and model
  2. Requests per month
  3. Average input tokens AND average output tokens per request
  4. Task type (exact 6 options):
     - `chat`
     - `classification/extraction`
     - `summarisation`
     - `code generation`
     - `RAG/Q&A`
     - `agentic/multi-step`
  5. Quality requirement (exact 3 options):
     - `must stay frontier`
     - `good enough is fine`
     - `cheapest that works`
  6. Share of input that is a repeated prefix (system prompt / shared context, 0–100%) — for prompt caching math
  7. Share of requests that can wait up to 24 hours (0–100%) — for batch pricing math
- **Persistence:** Form state MUST persist across page reloads (e.g., `localStorage` and/or URL state).

### Feature 2: Plain-English Intake (The ONLY Required AI Feature)
- Text box where users describe their workload in their own words, e.g.:
  > *"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."*
- Server-side LLM call converts free text into structured workload lines matching Feature 1.
- **Strict Validation:** Must use structured/JSON output and validate against a strict runtime schema (e.g., Zod) in code.
- **Human-in-the-Loop Review:** Show extracted fields to the user for review and editing **before** any cost is calculated. Visually mark/badge which values were **inferred** by the LLM.
- **Graceful Fallback:** If the LLM call fails, times out, hits the spend cap, or returns invalid data, fall back to the manual form with a clear message. **The tool must still work with AI turned off.**
- **Prompt Docs:** Put full prompts, schema, rationale, and failed attempts in `PROMPTS.md`.
- **CRITICAL AI BOUNDARY:** This intake parser is the **ONLY** place an LLM may be used. All cost calculations and recommendations MUST be 100% deterministic code.

### Feature 3: Deterministic Cost Engine
- **Baseline Cost:** Current monthly cost from verified published per-token prices (every price traced to an official URL + check date in `PRICING_SOURCES.md`).
- **5 Optimization Levers (Calculated per line & aggregated):**
  1. **Model Downgrade:** Cheapest models whose quality tier meets the user's quality requirement for that task type. Every tier placement MUST cite a public benchmark, leaderboard, or provider doc in `MODEL_TIERS.md`. ("Model X is better" is not a valid reason.)
  2. **Prompt Caching:** Savings if the repeated prefix were cached, using each provider's real cache write/read pricing (0% where unsupported).
  3. **Batch Pricing:** Savings on the share of traffic that can wait 24 hours, using each provider's real batch discount (0% where unsupported).
  4. **Routing:** Savings if a share of easy requests went to a small model and the rest stayed on the current/chosen model. **State your assumed split and justify why.**
  5. **Committed Capacity (Meterline):** Additional savings from Meterline's flat **20% off list price** (explicitly state this assumption).
- **NO DOUBLE-COUNTING (Mandatory Math Rule):**
  - Levers interact: caching or batch savings on an old model you just recommended replacing are NOT real savings.
  - **Open Decision for `/grill-with-docs`:** Debate and settle the exact sequential lever-stacking order and interaction rules—especially how **Routing** interacts with **Model Downgrade** across all 3 quality tiers—then display that order and rationale clearly in the UI and prove it with a unit test.

### Feature 4: Results Page (Screenshot & Share-Worthy)
- **Headline Numbers:** Big and clear Current Monthly Spend, Optimised Monthly Spend, and Annual Savings.
- **Per-Line Breakdown:** Current model & cost → Recommended change → Savings, with a 1-sentence reason.
- **Top 3 Model Options per Line:** Comparing monthly price, quality tier, and trade-off.
- **Lever Chart:** Visual chart showing how much each lever (downgrade, caching, batch, routing, committed capacity) contributes.
- **Smart Conditional CTAs (Trust & Conversion):**
  - **Savings > $1,000/month:** Surface **Meterline** prominently as the way to capture more savings (offer a call).
  - **Savings < $50/month OR already-efficient setup:** Say so honestly—do NOT invent fake savings. Offer a **"Tell me when prices drop for my stack"** email alert signup instead.
  - **Middle band ($50–$1,000/month):** Standard "Save & email my report" + shareable link flow.

### Feature 5: Lead Capture, Real Backend & Abuse Protection
- **Lead Form:** Email capture (only after results are shown), plus optional Company name, Role, and Monthly LLM Spend Band.
- **Real Database:** Store leads and reports in Supabase, Firebase, Cloudflare D1, Neon, or Postgres.
- **Real Transactional Email:** Send a real email (Resend, Postmark, or SES free tier) with a link to the saved report.
- **Abuse Protection (on BOTH Lead Form and LLM Endpoint):**
  - Per-IP rate limiting
  - Maximum input length validation
  - **Hard daily spend cap on LLM key:** Must be impossible for visitors to run up more than **$5/day** total.
  - Document all choices and exact cap-hit behavior in `ARCHITECTURE.md`.

### Feature 6: Shareable Public URL (Growth Loop)
- Unique public URL per saved report (e.g., `/r/[id]`).
- **Privacy Stripping:** Strip `email` and `company name` from the public version (never leak in HTML/API payloads); show only models, volumes, and savings.
- **Dynamic Social Previews:** Dynamically generated Open Graph (`og:image`) showing the savings figure + Twitter/X card meta tags.

### Bonus Features (Strictly AFTER All 6 MVPs + Docs + CI Are Complete)
- Live spot-check (paste 1 real prompt, compare current vs recommended model output with tight cap)
- Usage CSV import (OpenAI or Anthropic console export auto-fills form)
- Price-change alerts (re-run saved reports on price changes and email users)
- Embeddable `<script>` widget for bloggers
- Launch post (blog post or X thread)

---

## 3. Hard Technical Constraints & Auto-Rejection Traps

| Constraint | Compulsory Requirement |
| :--- | :--- |
| **Public Repo** | GitHub repository MUST be **public** before submission. |
| **Framework & Language** | React, Next.js, Vue, Svelte, SolidJS, or vanilla (justify in `ARCHITECTURE.md`). **TypeScript strongly preferred** (if plain JS, explain why). |
| **UI Libraries** | Tailwind, shadcn/ui, MUI, Mantine, headless primitives allowed. **BANNED:** Wix, Webflow, Framer, Bubble, prebuilt dashboard templates. |
| **Live Deployment** | Live reachable URL on Vercel, Netlify, Cloudflare Pages, Render, Fly.io, etc. Localhost screenshots do not count. |
| **Mobile Lighthouse** | Deployed URL MUST score: **Performance ≥ 85**, **Accessibility ≥ 90**, **Best Practices ≥ 90**. |
| **Security & Deps** | Zero secrets in repo or client bundle. All LLM calls server-side. No private dependencies or closed-source libraries. |
| **Cost Safety** | Hard server-side cap making it impossible to exceed **$5/day** on the LLM API key. |
| **Automated Tests** | Minimum **8 tests**: ≥ 5 on Cost Engine (MUST include 1 proving no double-counting) + ≥ 2 on LLM schema validation. |
| **CI Pipeline** | `.github/workflows/ci.yml` running lint, type-check, and tests on every push to `main`. Latest commit MUST have green checks. |
| **Git History** | Commits on **≥ 5 distinct calendar days** within the 6-day window (`git log --pretty=format:"%ad" --date=short | sort -u | wc -l`). Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`) with meaningful messages (NO `"wip"` or `"update"`). |
| **Ambiguity Rule** | No questions to the hiring team during the week. Make a reasonable assumption, log it in `BUILD_LOG.md`, and move on. |
| **Product Sense** | Design explicitly for **why an engineer trusts the output** (transparent math, cited prices, honest `< $50/mo` messaging, badged AI inferences). |

---

## 4. Compulsory Deliverables & Exact Templates

Submit **one Google Form** with: (1) Public GitHub repo URL, (2) Live deployed URL, and (3) All 14 required files at the **repository root** (double-check exact underscore filenames against the Google Form before submitting):

### A. Engineering Files (9 Required)

1. **`README.md`**
   - 2–3 sentences on what you built and who it's for
   - Link to deployed URL
   - **3+ screenshots** AND **demo video link**
   - Quick start: install, run locally, deploy, and required environment variables
   - **"Decisions"** section with **5 trade-offs** you made and why

2. **`ARCHITECTURE.md`**
   - System diagram (Mermaid or ASCII)
   - Data flow from plain-English input to final report
   - Why you chose your stack
   - How you keep LLM cost (≤ $5/day) and latency bounded + cap-hit behavior
   - What you'd change to handle **10,000 reports/day**

3. **`BUILD_LOG.md`** *(Most important file read — cross-checked against `git log`)*
   - **One entry per day for all 6 days** (even if Day 6 is a 0-hour buffer/submission day, include the entry with `Hours worked: 0` and a 1-line reason).
   - **EXACT REQUIRED FORMAT:**
   ```markdown
   ## Day 1
   YYYY-MM-DD
   **Hours worked:** X
   **Shipped today:**
   **Learned:**
   **Stuck on:**
   **Tomorrow:**
   ```

4. **`RETRO.md`** *(5 questions, **150–400 words EACH**)*
   1. Hardest bug you hit and how you found it (suspected, tried, worked).
   2. A decision you reversed during the week and what changed your mind.
   3. How your intake prompt evolved: show **one input that broke an early version** and how you fixed it.
   4. How you used AI coding tools: which ones, for what, what you didn't trust them with, and **one time they were wrong and you caught it**.
   5. Self-rating (1–10) on: discipline, code quality, design sense, problem-solving, and product thinking — with 1 sentence of reasoning each.

5. **`TESTS.md`**
   - Every automated test: file name, what it covers, how to run it (≥ 8 total: ≥ 5 cost engine incl. no double-counting, ≥ 2 LLM validation).

6. **`.github/workflows/ci.yml`**
   - Runs lint, type-check, and tests on every push to `main`. Must show green checks on latest commit.

7. **`PRICING_SOURCES.md`**
   - Every price in the engine with official URL and check date.
   - **EXACT REQUIRED FORMAT:**
   ```markdown
   ## Anthropic
   checked YYYY-MM-DD
   <model>: input $X / output $Y per 1M tokens <pricing URL>
   Prompt caching: write $X / read $Y per 1M tokens <URL> checked YYYY-MM-DD
   ```

8. **`MODEL_TIERS.md`**
   - Quality tiers per task type (all 6 task types), backed by public benchmark/leaderboard/provider doc links + notes on where judgment was used.

9. **`PROMPTS.md`**
   - Full LLM prompts, output schema, why written that way, and what was tried that didn't work.

### B. Entrepreneurial Files (5 Required — Worth 25% of Total Score!)

10. **`GTM.md`** *(300–700 words)*
    - Exact target user: specific job title + company stage (not "AI startups")
    - Trigger moment: what just happened and what they search for
    - Specific online hangouts: communities, newsletters, Discord servers, X lists
    - Concrete plan for first **100 users in 30 days with $0 paid budget**
    - One distribution channel **only Meterline** could use
    - What good Week-1 numbers look like

11. **`UNIT_ECONOMICS.md`** *(300–700 words)*
    - Converted customer value to Meterline (state margin & contract size assumptions)
    - CAC for each channel in `GTM.md`
    - Required conversion rates (`report -> call booked -> paying customer`) to be profitable
    - Math for what must be true to drive **$1M ARR in 18 months**

12. **`CUSTOMER_CONVERSATIONS.md`** *(3 REAL conversations, **150–300 words EACH** — NEVER FAKE)*
    - 3 real 10–15 min calls with people who pay for LLM APIs (devs, founders, eng leads).
    - Per convo: name/initials, role, company stage, approx. monthly LLM spend, **3+ direct quotes**, most surprising thing said, and **what it changed in your product**.

13. **`LANDING_COPY.md`**
    - Hero headline (**≤ 10 words**) and subheadline (**≤ 25 words**)
    - Primary CTA copy
    - Social proof block (mocked is fine; MUST label as mocked)
    - FAQ with 5 real questions, MUST include `"Is my data stored?"` and `"How accurate is this?"`

14. **`METRICS.md`** *(200–500 words)*
    - North Star metric and why (fit for an infrequent lead-gen tool — **NOT DAU**)
    - 3 input metrics driving it
    - What to instrument first
    - What number would make you change direction

---

## 5. Evaluation Rubric (100 Points)

| Dimension | Weight | What Scores Well |
| :--- | :---: | :--- |
| **Entrepreneurial thinking** | **25** | GTM, unit economics math, 3 real customer conversations, landing copy, metrics |
| **Engineering skills** | **15** | Clean 5+ day git history, green CI, 8+ working tests, live deployment, accessibility |
| **Thinking** | **15** | Depth in `ARCHITECTURE.md`, specific `RETRO.md`, non-trivial Decisions in `README.md` |
| **Programming skills** | **15** | Readable TypeScript, good types & abstractions, zero bugs on main path |
| **AI judgment** | **10** | Reliable schema-validated intake, graceful fallback, $5/day cap, zero AI in math |
| **Cost engine quality** | **10** | Defensible pricing & tier logic an eng lead managing an LLM budget trusts |
| **Discipline & effort** | **10** | 6 dated `BUILD_LOG.md` entries, commits on 5+ days, all 6 MVP features polished |

---

## 6. Strict 5-Day Build Schedule & Hard AI STOP Protocol

> **MANDATORY AGENT RULE:**
> Execute **ONLY** the active day's scope. At the end of each day:
> 1. Run lint, type-check, and tests locally.
> 2. Help the human write today's honest `BUILD_LOG.md` entry (ask for their real hours worked and blockers).
> 3. **STOP IMMEDIATELY.** Do NOT scaffold, code, or commit anything from the next day until the user opens a fresh session on the next calendar day and says `"Start Day N"`.
>
> **Commit Discipline:** Make **3–5 small, atomic Conventional Commits per day** (never one giant end-of-day dump). Every message must state *what* and *why* (e.g., `fix(intake): fall back to manual form when LLM JSON fails schema`).
> **Calendar Math:** Building across Days 1–5 automatically satisfies the **≥ 5 distinct commit days** rule while leaving **Day 6** as a stress-free buffer/final-check day (still logged in `BUILD_LOG.md`).

### Day 1 — Discovery, Verified Data, Scaffold & CI
- **Human Action (Outside Repo):** Message 8–12 developers/founders/eng leads TODAY to book 3 real 10–15 min calls for Days 2–4.
- **Build Scope:**
  - Run `/grill-with-docs` to settle product name, tech stack, lever-stacking order, `GLOSSARY.md`, and `docs/adr/`.
  - Initialize TypeScript app + linter + test runner + `.github/workflows/ci.yml` + smoke test (green CI on Day 1).
  - Verify live pricing for ≥ 6 providers (3 tiers each + cache + batch) and write `PRICING_SOURCES.md` + typed model catalog (`src/data/models.ts`).
  - Verify public benchmarks/leaderboards and write `MODEL_TIERS.md` + typed quality tier matrix.
- **Target Commits (3–4):** `chore: scaffold app, typescript config, and ci workflow`, `docs: add verified model pricing sources and quality tiers`, `feat(catalog): add typed 6-provider model and tier catalog`, `docs: add day 1 build log`.
- **⛔ HARD STOP GATE:** Green CI on `main`; Day 1 `BUILD_LOG.md` committed. **STOP HERE.**

### Day 2 — Deterministic Cost Engine, Unit Tests & Persistent Input Form
- **Build Scope:**
  - Implement pure deterministic cost engine (`src/lib/cost-engine/`) covering baseline + all 5 levers in strict non-double-counting order, per-line 1-sentence reasons, top-3 model options with trade-offs, and lever contribution totals.
  - Write **≥ 6 unit tests** (including explicit proof of zero double-counting, `< $50/mo`, `> $1,000/mo`, and unsupported cache/batch providers).
  - Build multi-line Workload Input Form with all 7 fields and reload persistence (`localStorage`).
- **Target Commits (4–5):** `feat(engine): implement deterministic cost engine and 5 levers`, `feat(engine): add top-3 model comparator and lever breakdown`, `test(engine): add unit tests proving no lever double-counting`, `feat(ui): build persistent multi-line workload input form`, `docs: add day 2 build log`.
- **⛔ HARD STOP GATE:** All engine tests pass in CI; manual form persists across reloads; Day 2 `BUILD_LOG.md` committed. **STOP HERE.**

### Day 3 — Plain-English AI Intake, Guardrails & Results Dashboard
- **Build Scope:**
  - Build server-side Plain-English Intake endpoint with structured JSON output, strict Zod validation, per-IP rate limiting, max input length, and hard **$5/day spend cap**.
  - Build review/edit UI showing extracted fields with **"Inferred"** badges before calculation, plus graceful fallback to manual form if AI fails/times out/is disabled.
  - Write **≥ 3 automated tests** for LLM schema validation & fallback behavior. Document prompts & failing inputs in `PROMPTS.md`.
  - Build polished, screenshot-worthy Results Page: big headline numbers, per-line breakdown, top-3 model comparisons, visual lever chart, and conditional CTAs (`> $1,000/mo` Meterline pitch, `< $50/mo` honest price-drop alert).
- **Target Commits (4–5):** `feat(intake): add server-side plain-english parser with zod schema`, `feat(security): add ip rate limiting, input cap, and $5/day spend guard`, `test(intake): validate llm json parsing and fallback behavior`, `feat(results): build savings dashboard, lever chart, and tiered ctas`, `docs: document intake prompts and day 3 build log`.
- **⛔ HARD STOP GATE:** App works end-to-end locally with AI ON and AI OFF; CI green; Day 3 `BUILD_LOG.md` committed. **STOP HERE.**

### Day 4 — Database, Transactional Email, Shareable OG URL & Live Deploy
- **Build Scope:**
  - Connect real hosted DB (Supabase/Neon/Postgres/D1) to store leads & reports.
  - Connect real transactional email (Resend/Postmark/SES) sending the report link, with abuse protection on the lead form.
  - Build public shareable route (`/r/[id]`) stripping `email` and `company name`, plus dynamic Open Graph image (`og:image`) showing the savings figure + Twitter/X card meta tags.
  - Deploy live to production (Vercel/Netlify/etc.) and verify DB, email, and OG preview in production.
  - Incorporate concrete product tweaks from your completed customer interviews so real commits tie directly to `CUSTOMER_CONVERSATIONS.md`.
- **Target Commits (4–5):** `feat(leads): persist reports to db and send transactional email`, `feat(share): add privacy-stripped public route and dynamic og image`, `feat(ux): apply feedback from customer conversations`, `docs: add day 4 build log`.
- **⛔ HARD STOP GATE:** Live URL works end-to-end; PII stripped on public URL; OG image renders savings; Day 4 `BUILD_LOG.md` committed. **STOP HERE.**

### Day 5 — Lighthouse Polish, All Business & Engineering Docs, Demo Video & Audit
- **Build Scope:**
  - Run **Mobile Lighthouse** on live deployed URL and optimize until **Performance ≥ 85**, **Accessibility ≥ 90**, and **Best Practices ≥ 90**.
  - Co-author all 5 Entrepreneurial docs with strict word counts: `CUSTOMER_CONVERSATIONS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md` (and apply copy to landing page), `METRICS.md`.
  - Write final Engineering docs: `ARCHITECTURE.md` (with Mermaid diagram + 10k/day scaling), `TESTS.md`, `RETRO.md` (5 answers, 150–400 words each), and `README.md` (5 Decisions, live URL, 3+ screenshots, demo video link, quick start).
  - Run **Final Pre-Submission Audit:**
    - `git log --pretty=format:"%ad" --date=short | sort -u | wc -l` → **≥ 5**
    - Public GitHub repo confirmed; zero secrets in repo or client bundle
    - All 14 root Markdown files present with exact filenames and required sections
    - `.github/workflows/ci.yml` shows **green checks** on latest `main` commit
    - Incognito test of live URL (AI intake, manual fallback, results, lead email, public URL, OG card)
- **Target Commits (3–4):** `perf(a11y): hit mobile lighthouse performance and accessibility targets`, `docs(business): add gtm, unit economics, metrics, copy, and interviews`, `docs(eng): complete architecture, retro, tests, and readme with media`, `docs: add day 5 build log`.
- **⛔ HARD STOP GATE:** Product is 100% ship-ready on Day 5.

### Day 6 — Buffer, Final Sanity Check & Submission (Required for 6-Day `BUILD_LOG.md`)
- Perform a final 15-minute live-URL & Google Form check before **11:59 PM IST**.
- Add the mandatory **Day 6** entry to `BUILD_LOG.md` (either logging your final QA/submission polish or `Hours worked: 0` with a 1-line note that the build finished on Day 5 and was submitted on Day 6), commit (`docs: add day 6 build log`), verify green CI, and submit the Google Form.