# Privacy-Stripped, Server-Recomputed Report Snapshots

Publicly shareable `/r/[id]` reports are stored in a `reports` table separate from PII in `leads`, use a 10-character URL-safe `nanoid`, recompute all cost math server-side from validated workload lines (max 20 lines) with the catalog's `pricing_checked_date`, and reuse the same `report_id` idempotently when a user copies a share link and later submits their email for unchanged inputs.

## Considered Options

- **Store workload + email on one table and filter fields in UI**: Higher risk of accidentally leaking `email`, `company_name`, or raw intake prompts in RSC payloads, API responses, or OG endpoints.
- **Accept client-calculated savings totals on snapshot creation**: Allows trivial spoofing of dollar figures on dynamic Open Graph images.

## Consequences

- Draft workload state lives in `localStorage` (hydrated client-side after mount with a `schemaVersion` key and zero lead PII).
- Anonymous snapshot creation (`Copy Shareable Link`) is rate-limited per hashed IP in Postgres (`~20/hr/IP`) to protect Neon free storage, and `/r/[id]` sets `robots: noindex` while keeping Open Graph and Twitter/X card meta tags accessible to social crawlers.
