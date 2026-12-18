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

## Day 2
2026-12-18
**Hours worked:** 2 hours
**Shipped today:**
- `09e606e` — `ci: bump actions to v7 for native Node 24 support` (updated GitHub's helper checks to v7 so they run cleanly on Node 24 without old warnings).
- `5e15ce7` — `feat(engine): implement deterministic 5-lever cost engine waterfall` (built the savings math in 5 clear steps so we never count the same savings twice).
- `2790be9` — `test(engine): add unit tests and initial TESTS.md` (wrote math checks and started our test list in `TESTS.md`).
- `c84486f` — `feat: add multi-line workload form with local draft persistence` (built a form and table for up to 20 AI usage rows that saves in your browser with no name, email, or personal info).
- `0b909a8` — `docs: clarify ADR-0002 global step-1 downgrade in spec` (made `docs/spec.md` match `ADR-0002` so Step 1 checks every company).
- `e9b12cd` — `fix(engine): align step-1 downgrade, topOptions, quality guard, and reasons with ADR-0002` (made Step 1 pick the cheapest qualifying model from all 6 companies, kept the best pick in the Top 3 list, and added a warning if you pick a tiny model like `GPT-6 Luna` for top-tier work).
- `410e945` — `fix(ui): harden workload draft persistence, strict schema validation, and form state resets` (stopped long numbers from wiping saved rows, cleared old dollar answers on edits, and kept errors and browser memory fresh).
- `901f005` — `docs: add Next.js agent rules to AGENTS.md` (saved the Next.js helper note in `AGENTS.md` so future chats read the right Next.js docs).
- Tested everything: lint, type-check, build, 19 passing tests across 5 test files, green GitHub Actions CI, and 6 manual checks on the webpage (raw JSON, long decimal refresh, preview reset on edit, empty/over-100 error messages, `GPT-6 Luna` warning, no personal info in browser storage, and Clear button).
**Learned:**
- Spending 4 hours planning and answering tough questions yesterday paid off big time today. I just picked up today's list and finished it in 2 hours.
- Checking today's new code against yesterday's saved commit kept everything lined up cleanly.
- Seeing a simple table on the page made it much easier to click around and check if the math made sense.
**Stuck on:**
- Running `/code-review` against yesterday's commit (`b43154c`) found 6 bugs that I tracked down and fixed:
  1. Typing a really long number in one box wiped the whole saved form back to 1 starter row. Fixed it so other rows stay safe.
  2. Step 1 stayed inside the same company instead of checking all 6 companies, so the best pick dropped out of the Top 3 list. Fixed it to follow `ADR-0002`.
  3. Changing a box, picking a new company, or adding a row left old dollar answers on screen, and fixing 1 wrong box hid the top error message too soon. Fixed both.
  4. Leaving a box empty could quietly turn into `0`, and saved browser memory could go stale after leaving the page. Fixed both and added tests.
  5. Picking a tiny model (`GPT-6 Luna`) while asking for the strongest model (`must stay frontier`) showed no warning. Fixed it so a clear warning shows up.
  6. Fixed small wording mistakes (like saying caching and batch together when only one applied) and swapped hardcoded `"23"` for the real catalog count.
**Tomorrow:** Day 3 (`2026-12-19`) — build the plain-English AI box (using Gemini Flash-Lite with safety rules) and the full Results page.
