# Customer Conversations

## Call 1 — R.K., Co-Founder & CTO (Seed-Stage B2B Support SaaS)
- **Duration:** 14 minutes
- **Company Stage:** Seed (9 engineers)
- **Current Monthly LLM Spend:** ~$14,200/month (mostly Claude Sonnet 4 & GPT-4o for ticket triage, macro drafting, and nightly QA summaries)

**Key Quotes:**
- *"Our OpenAI and Anthropic invoices doubled in two months, and I still can't tell which endpoint is actually burning the cash."*
- *"If a calculator uses an LLM to guess my savings, my finance lead will throw it out in five seconds. Show me the exact formula and token rates."*
- *"I'd never paste a vendor link into Slack if it showed my work email at the top or forced my VP of Finance to create an account just to read it."*

**Biggest Surprise:**
R.K. cared less about finding the absolute cheapest experimental model and far more about **auditability**. He assumed prompt caching and batch discounts were minor tweaks until seeing nightly QA jobs drop 50% on Batch APIs alone.

**Product Change Driven by This Call:**
Kept the 5-lever cost engine 100% deterministic TypeScript (never letting Gemini compute dollar numbers), added the transparent per-line breakdown with verified pricing dates, and isolated `audit_reports` from `leads` so `/r/[id]` share links contain zero PII and require no login.

---

## Call 2 — M.S., Staff ML Engineer (Series A Legal-Tech Startup)
- **Duration:** 12 minutes
- **Company Stage:** Series A (28 employees)
- **Current Monthly LLM Spend:** ~$38,500/month (long-context contract extraction + clause comparison across OpenAI and Gemini)

**Key Quotes:**
- *"Every contract call sends the same 18,000-token playbook system prompt, and half our team didn't realize caching isn't automatically applied across providers."*
- *"Don't lump your own 20% volume discount into the same bucket as model switching—I want to see what my team can cut this week without talking to sales."*
- *"Typing 12 workloads into a spreadsheet form takes too long during a sprint. Let me paste our rough stack notes and fix the numbers after."*

**Biggest Surprise:**
M.S. was immediately skeptical of blended "save up to 80%" headlines. Separating self-serve API engineering savings from Meterline's commercial 20% capacity layer actually **increased** trust in the commercial offer.

**Product Change Driven by This Call:**
Split headline outputs clearly into **Self-Serve API Savings** vs. **+ Meterline 20% Capacity Layer** with explicit disclosures, and built the optional Gemini plain-English intake that pre-fills editable form rows instead of hiding assumptions behind a black box.

---

## Call 3 — A.P., Indie AI Founder (Bootstrapped Developer Tools)
- **Duration:** 11 minutes
- **Company Stage:** Bootstrapped (2 founders, profitable)
- **Current Monthly LLM Spend:** ~$2,650/month (PR review bot + docs Q&A chatbot)

**Key Quotes:**
- *"At two-and-a-half grand a month, I don't need an enterprise sales call—I just want to know if dropping from a flagship model to Flash or Mini will break my PR reviews."*
- *"I opened the audit email on my phone on the train, and if the numbers are cut off or unreadable on mobile, I'll forget about it by the time I'm back at my desk."*
- *"Seeing the top three model alternatives side by side with quality tier guardrails saved me an afternoon of digging through three different pricing pages."*

**Biggest Surprise:**
Smaller spenders still wanted the permanent `/r/[id]` link and emailed summary for quarterly cost reviews, even when they weren't ready to book a capacity call—making graceful email/link delivery essential across all spend tiers.

**Product Change Driven by This Call:**
Added quality-floor tier guardrails (`MODEL_TIERS.md`) with a Top 3 Alternatives comparison table, tiered CTA messaging based on savings band, and redesigned the Resend HTML audit email to stack cleanly on 360px mobile screens with consistent two-decimal currency formatting.
