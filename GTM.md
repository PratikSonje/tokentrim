# Go-To-Market Plan (`GTM.md`)

## Exact Target User

- **Primary buyer & champion:** CTOs, VPs of Engineering, and Staff ML / AI Infrastructure Engineers at **Seed to Series B software companies** (10–120 employees) spending **$5,000–$100,000/month** across OpenAI, Anthropic, Google Gemini, or hosted open-weight APIs.
- **Why this segment:** Pre-seed teams spend too little (`< $500/mo`) for optimization or committed capacity to matter, while Fortune 500 enterprises already have multi-year cloud commits and procurement teams. Seed–Series B teams ship fast on one frontier model per feature and feel immediate margin pain once usage scales.

---

## Trigger Moment

1. **Monthly API Invoice Shock:** The team ships a customer-facing chat agent or nightly classification pipeline, and their OpenAI/Anthropic bill jumps 2–4x in a single billing cycle.
2. **CFO / Board Margin Review:** Ahead of a Series A/B fundraise or quarterly board deck, finance asks why AI inference COGS are compressing SaaS gross margins below 70%.
3. **Engineering Search Intent:** The lead searches *"how to reduce OpenAI API bill"*, *"LLM prompt caching vs batch API savings"*, or *"when to route GPT-class traffic to smaller models"*.

---

## Specific Online Hangouts

- **Hacker News (`Show HN`):** Technical founders and Staff Engineers who respond to transparent, formula-backed tools with zero login friction.
- **Reddit (`r/LocalLLaMA`, `r/MachineLearning`, `r/SaaS`):** Engineers actively debating open-weight hosted pricing (Together AI, DeepSeek) vs. closed frontier APIs.
- **Engineering Discords:** *AI Engineer*, *Latent Space*, and *MLOps Community* channels dedicated to inference cost optimization and evaluation.
- **LinkedIn & X Engineering Lists:** AI infrastructure leads, FinOps practitioners, and newsletters such as *The Pragmatic Engineer*, *Latent Space*, and *TLDR AI*.

---

## 30-Day Plan to 100 Users ($0 Paid Ad Budget)

1. **Week 1 — Transparent Launch & Benchmark Teardowns (Target: 35 users):**
   - Publish a `Show HN` post titled *"TokenTrim: Deterministic 5-lever LLM cost audit with zero AI math"* linking straight to the live calculator (zero signup wall) plus `PRICING_SOURCES.md`.
   - Share 3 concrete workload teardowns on X and LinkedIn (e.g., *"Why a 200k-ticket nightly classifier on Opus costs $1,136/mo when Batch + tiering cuts it by 90%+"*) linking to public `/r/[id]` snapshots.
2. **Week 2 — Community Deep-Dives (Target: 30 users):**
   - Post side-by-side findings in `r/LocalLLaMA` and MLOps/Latent Space Discords comparing DeepSeek off-peak rules, Mistral non-stacking batch rules, and Together AI serverless caching using real data from `MODEL_TIERS.md`.
3. **Week 3 — Direct Founder & Eng-Lead Outreach (Target: 20 users):**
   - Message 40 Seed–Series B CTOs whose teams recently launched AI copilots or support bots, sending a tailored pre-filled `/r/[id]` benchmark link modeled on their public use case rather than a cold pitch.
4. **Week 4 — Shareable `/r/[id]` Loop & Newsletter Pitches (Target: 15+ users):**
   - Pitch the open methodology and anonymized cost benchmarks to *TLDR AI* and *Latent Space* curators; rely on engineers sharing `/r/[id]` Slack links (with clean OG cards) to VP Engineering and CFO stakeholders.

---

## Meterline-Only Distribution Channel

**Capacity-Arbitrage Benchmark Teardowns via Meterline's Committed-Pool Waitlist & Gateway Telemetry:**
Generic cost calculators only give static spreadsheets. Because Meterline operates a committed-capacity pool and cross-provider routing gateway, Meterline can publish **live, anonymized multi-provider capacity benchmarks** (showing real savings unlocked when bundling 20% committed capacity on top of self-serve API changes) and route inbound high-spend `/r/[id]` audits directly into capacity-matching reservations without forcing teams into enterprise lock-in.

---

## Good Week-1 Numbers

- **150+** unique landing page visitors
- **35+** completed multi-line audits (`>= 23%` visitor-to-audit completion)
- **12+** saved/shared `/r/[id]` reports (`~35%` of completed audits)
- **6+** email lead captures (`>= 2` in the `> $1,000/mo` high-savings band)
- **2+** qualified Meterline capacity calls booked
