# Unit Economics (`UNIT_ECONOMICS.md`)

## Customer Value, Margin & Contract Assumptions

**TokenTrim** converts high-spend engineering teams into **Meterline** committed-capacity and routing gateway customers.

- **Representative Target Account:** Seed–Series B software company spending **$25,000/month** at list API prices before optimization.
- **Post Self-Serve Optimization Spend:** Applying Model Downgrade, Task Routing, Prompt Caching, and Batch Pricing typically cuts list spend by ~40–60% for mixed workloads, leaving **~$12,500/month** (`$150,000/year`) of ongoing LLM API spend.
- **Meterline Committed Capacity Offer:** Meterline sells committed capacity at a flat **20% discount off list price** (`$10,000/month` billed to the customer, saving them an extra **$2,500/month** or **$30,000/year**).
- **Meterline Wholesale Cost & Gross Margin:** Meterline procures aggregated enterprise reserve capacity across providers at **~32% off list** (`$8,500/month` wholesale cost on `$12,500` list value).
  - **Monthly Gross Revenue (Committed Spend):** `$10,000/month` (`$120,000/year` GMV)
  - **Meterline Net Revenue / Gross Profit (15% spread on customer spend):** **`$1,500/month`** = **`$18,000` Net ARR per customer** (or **15% gross margin** on committed GMV; ~85% software/gateway margin on the net spread after minimal routing infrastructure overhead).
- **Assumed Retention:** 18-month average customer lifetime (`1.5x` annual net value = **$27,000 LTV** per closed account).

---

## Customer Acquisition Cost (CAC) by GTM Channel

TokenTrim launches with **$0 paid advertising spend**, so CAC reflects founder/engineering time (valued at `$100/hour`) plus negligible infra cost (`$0/mo` Vercel/Neon/Gemini free tiers):

| GTM Channel | Effort / Cost per Month | Closed Customers / Month | Blended CAC |
| :--- | :--- | :---: | :---: |
| **Show HN, Reddit & AI Discords** | 12 hrs writing teardowns + replies (`$1,200`) | 2.0 | **`$600`** |
| **Direct CTO Outbound with `/r/[id]` Benchmarks** | 10 hrs researching & emailing 40 leads (`$1,000`) | 1.5 | **`$667`** |
| **Organic `/r/[id]` Slack/Email Viral Shares** | `$0` incremental acquisition cost | 1.0 | **`<$50`** |
| **Blended Portfolio Average** | ~`$2,200/mo` time-cost equivalent | ~4.5 | **`~$489`** |

Even with a conservative `$500` blended CAC, **LTV:CAC is ~54:1** (`$27,000 / $500`) and CAC payback occurs in **under 2 weeks** (`< 0.4 months` of `$1,500/mo` net profit).

---

## Funnel Conversion Rates & Profitability Check

Required conversion funnel from cold visitor to paying Meterline customer:

1. **Visitor → Completed Audit:** **25%** (frictionless zero-login UI + plain-English intake)
2. **Completed Audit → Qualified Lead (`> $1,000/mo` savings & email submitted):** **18%**
3. **Qualified Lead → Discovery / Capacity Call Booked:** **40%**
4. **Call Booked → Closed Paying Customer:** **25%**

**End-to-End Visitor-to-Customer Conversion:** `0.25 × 0.18 × 0.40 × 0.25 = 0.45%` (**~222 visitors per closed customer**). Because TokenTrim runs on `$0/mo` serverless free tiers and `$0` ad spend, every closed account (`$1,500/mo` net margin) is contribution-positive from Month 1.

---

## Math to $1,000,000 Net ARR in 18 Months

- **Target:** **`$1,000,000` Net ARR** (Meterline gross profit / net revenue spread, not just pass-through token GMV).
- **Required Active Customers at Month 18:**
  $$\frac{\$1,000,000}{\$18,000\text{ Net ARR/customer}} \approx \mathbf{56\text{ active paying customers}}$$
  *(Accounting for ~8% annual logo churn, TokenTrim needs **~60 total new customers closed over 18 months**, or an average of **3.3 new customers/month**, ramping from 1–2/month in Q1 to 5–6/month in Months 13–18 as `/r/[id]` sharing compounds.)*
- **Required Funnel Volume at Steady State (5 closed deals/month in Year 2):**
  - **20** capacity calls booked/month (`25%` close rate)
  - **50** qualified `> $1,000/mo` leads/month (`40%` call booking rate)
  - **~280** completed audits/month (`18%` qualified lead rate)
  - **~1,120** monthly visitors (`25%` audit completion rate) — achievable via 1–2 high-signal benchmark posts/month plus compounding `/r/[id]` referrals without paid ads.
