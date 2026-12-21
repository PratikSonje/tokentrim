# Engineering Devlog (`DEVLOG.md`)

Chronological engineering log mapping shipped milestones, key commits, and automated test growth across the 5-day build (`2026-12-17` to `2026-12-21`). See [BUILD_LOG.md](./BUILD_LOG.md) for daily hours, reflections, and blockers.

---

## 2026-12-17 — Architecture, Verified Catalog & CI Foundation
- **Key Commits:** `a4fb9d5`, `400b835`, `a030216`, `e0c949e`, `aa3f6e2`, `b43154c`
- **Shipped:**
  - Settled domain language (`GLOSSARY.md`), product spec (`docs/spec.md`), and architectural decisions (`docs/adr/0001`–`0005`).
  - Scaffolded `Next.js 16.5.2` (App Router, strict TypeScript, Tailwind CSS v4), ESLint, Vitest, and GitHub Actions CI (`.github/workflows/ci.yml`).
  - Verified live pricing and benchmark qualifications across **23 models and 6 providers** (`PRICING_SOURCES.md`, `MODEL_TIERS.md`, `src/data/models.ts`).
- **Verification:** `1` smoke test file + `4` catalog integrity tests (`5` total tests passing).

## 2026-12-18 — Deterministic 5-Lever Cost Engine & Persistent Workload Form
- **Key Commits:** `09e606e`, `5e15ce7`, `2790be9`, `c84486f`, `0b909a8`, `e9b12cd`, `410e945`, `901f005`, `b229cba`
- **Shipped:**
  - Implemented `calculateLineCost` and `calculateWorkloadCost` (`src/lib/cost-engine/index.ts`) enforcing strict sequential lever stacking (`Model Downgrade → Task Routing → Prompt Caching → Batch Pricing → Meterline 20%`) with zero double-counting, deterministic tier escalation (`smallest → mid-tier → flagship`), current-model cost guards, and Top-3 model comparisons.
  - Built the 7-field multi-line `WorkloadForm` (`src/components/WorkloadForm.tsx`) backed by `localStorage` (`tokentrim.workload.draft.v1`) and strict Zod validation (`src/lib/workload-schema.ts`, `src/lib/workload-draft-store.ts`).
  - Hardened draft sanitization so oversized numeric edits or missing values never wipe sibling rows or coerce blanks to `0`.
- **Verification:** `19` tests passing across `5` files (`TESTS.md` initialized).

## 2026-12-19 — Plain-English Gemini Intake, Guardrails & Results Dashboard
- **Key Commits:** `d2217bd`, `0e324cb`, `19c3c8b`, `2442c59`, `3c3c4f8`, `2aa7fc8`, `f89e8ce`, `ad7f70d`, `3fb9be8`, `e437e00`, `dd02bd9`
- **Shipped:**
  - Built `POST /api/intake` (`src/app/api/intake/route.ts`, `src/lib/intake/`) using `gemini-3.5-flash-lite` (`thinkingLevel: "MINIMAL"`), strict `z.strictObject` validation, delimiter-escape neutralization, `2,000`-char / `16 KB` byte caps, `10/hr/IP` rate limiting, and `$5.00/day` / `500/day` spend reservation.
  - Fixed fail-open toggle edge case (`AI_INTAKE_ENABLED` now requires `"true"`), simplified `GEMINI_WORKLOAD_JSON_SCHEMA` for Gemini 3.x compatibility, and rejected `rejected: true` / empty / all-9-fields-inferred fallback rows with `422` without wiping existing drafts.
  - Built the full `ResultsDashboard` (`LeverWaterfall`, `LineBreakdownSection`, `ResultsCtaShell`) separating **Self-Serve API Savings** from **+ Meterline 20%** with honest disclosures and tiered CTAs.
- **Verification:** `37` tests passing across `9` files; documented prompts and failing cases in `PROMPTS.md`.

## 2026-12-20 — Neon Postgres, Resend Email, Shareable `/r/[id]` & Hardening
- **Key Commits:** `1b1dccd`, `7390364`, `de9aeaf`, `714ab7e`, `110f289`, `16f3b60`
- **Shipped:**
  - Added `db/schema.sql` (`intake_rate_limits`, `api_rate_limits`, `intake_daily_usage`, `audit_reports`, `leads`), `scripts/migrate.mjs`, and `PostgresIntakeGuardStore` (`src/lib/intake/postgres-guard-store.ts`), failing closed with `503` in production if `DATABASE_URL` is missing.
  - Built `POST /api/reports` and `GET /r/[id]` (`src/lib/reports/repository.ts`, `src/app/r/[id]/page.tsx`) with server-side cost recomputation, 128-bit base64url IDs, strict zero-PII isolation, and `noindex, nofollow` metadata.
  - Built `POST /api/leads` and `src/lib/email/` (`buildReportEmail`, `sendReportEmail` via Resend) with honeypot filtering, scoped `5/hr/IP` rate limiting, HTML escaping + CRLF sanitization, mobile-safe stacked email cards, and `resolveShareOrigin` protection against `Host` header injection.
- **Verification:** `65` tests passing across `16` files; live Neon Postgres and Resend end-to-end tests verified.

## 2026-12-21 — Security Headers, SEO Setup, Comment Cleanup, Final Docs & Vercel Deploy
- **Key Commits:** `8495422`, `2b9a51a`, `0df43d5`, `6d63f3a` (plus final live-URL wrap-up commit)
- **Shipped:**
  - Added HTTP security headers and `/api/:path*` `Cache-Control: no-store` in `next.config.ts`, brand `icon.svg`, `sitemap.ts`, `robots.ts` (`/r/` and `/api/` disallowed), static `1200x630` `opengraph-image.tsx` (`next/og`), canonical URL metadata in `layout.tsx`, and mobile responsiveness polish.
  - Performed a full production comment cleanup across `src/` and `scripts/`, added `sitemap.test.ts` and expanded `robots.test.ts`, organized 5 UI screenshots in `docs/screenshots/`, wrote `ARCHITECTURE.md`, and completed all business/retrospective root docs (`GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `LANDING_COPY.md`, `CUSTOMER_CONVERSATIONS.md`, `RETRO.md`, `BUILD_LOG.md`).
  - Deployed live to Vercel (`https://tokentrim-ruddy.vercel.app`) and ran production smoke tests verifying Gemini AI intake, Neon Postgres persistence, Incognito `/r/[id]` + 404 screen, SEO routes, and live Resend email opened on mobile.
- **Verification:** `npm run lint`, `npm run type-check`, `npm test` (**70 tests across 18 files**), and `npm run build` all green.
