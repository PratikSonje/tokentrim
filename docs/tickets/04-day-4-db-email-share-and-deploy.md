# Ticket 04 — Day 4: Database, Transactional Email, Shareable OG URL & Live Deploy

**Status:** ready-for-human  
**Blocked by:** 03-day-3-intake-guardrails-and-results  
**Target Day:** Day 4

## Scope

1. Connect Neon Postgres (`reports`, `leads`, `daily_llm_spend`, `ip_rate_limits`) with strict PII separation and server-recomputed snapshots (max 20 lines, `pricing_checked_date`, idempotent `report_id` reuse, hashed-IP rate limit on anonymous snapshot POST).
2. Connect Resend transactional email with report link and lead-form rate limiting.
3. Build `/r/[id]` (`robots: noindex`, PII-stripped) + dynamic `next/og` `og:image` + Twitter/X meta tags.
4. Deploy live to Vercel, verify production DB/email/OG card, apply concrete tweaks from real `CUSTOMER_CONVERSATIONS.md`, log Day 4 `BUILD_LOG.md`, and **HARD STOP**.
