# Build Log

## Day 1
2026-12-17
**Hours worked:** 4 hours 25 minutes
**Shipped today:**
- `400b835` — `docs: add glossary, adrs, spec, and day 1-5 tickets` (configured `AGENTS.md`, `docs/agents/`, `GLOSSARY.md`, `docs/adr/0001`–`0005`, `docs/spec.md`, and `docs/tickets/`).
- `a030216` — `chore: scaffold next.js 16.5.2 app, typescript config, vitest, and ci workflow` (Next.js 16.5.2 App Router, strict TypeScript, Tailwind CSS v4, ESLint, Vitest, `.env.example`, `.github/workflows/ci.yml`, and smoke test).
- `e0c949e` — `docs: add verified model pricing sources, quality tiers, and spec verification targets` (`PRICING_SOURCES.md`, `MODEL_TIERS.md`, updated `docs/spec.md` & `docs/adr/0003` from primary official provider pages and benchmarks).
- `aa3f6e2` — `feat(catalog): add typed 23-model 6-provider catalog and integrity tests` (`src/data/models.ts` and `src/data/models.test.ts`; `lint`, `type-check`, `vitest`, and `next build` all passing).
**Learned:**
- How to use Matt Pocock's skills to plan first and code later.
- Had a 2-hour Q&A session to check my idea from every side.
- Checked real AI prices on official pages. Found surprises: OpenAI is not free (so I picked free Gemini), DeepSeek only has 2 models, Together AI only gives batch discounts on audio, and some models change price or shut down soon.
- How to sort AI models by job type, so a weak model is never picked for hard work like coding.
- How to keep the whole app free and safe (spending limits and hiding private info).
**Stuck on:**
- Fixing my docs after double-checking them with Gemini.
- Planning the whole app and splitting it cleanly into 5 days.
- Keeping the coding helper on one step at a time instead of rushing ahead.
- Setting up Git and clicking "Allow" many times for tiny check scripts.
**Tomorrow:** Day 2 — build the cost math, write tests, and start TESTS.md.
