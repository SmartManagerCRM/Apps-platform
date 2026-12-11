# Database
PostgreSQL. Source of truth: `db/schema.sql` (idempotent; apply with `npm run db:migrate`). Tables: `users, sessions, email_tokens, categories, products, product_media, pricing_plans, payment_providers, orders, transactions, subscriptions, entitlements, licenses, license_activations, downloads, download_versions, download_logs, faqs, pages, contact_messages, settings, ui_overrides, audit_log, rate_limits`.
- Translated content is JSONB `{en,fr,ar}` (English fallback). Money is `numeric(12,2)`; **no prices are seeded** (NULL = "price not published").
- Constraints: unique `(provider_id, provider_event_id)` on `transactions` (webhook idempotency); published download versions must have a file or an external store URL.
- Passwords: scrypt. Session/email tokens: only SHA-256 hashes stored. IPs: only keyed hashes.
- Schema changes: add new idempotent statements to `db/schema.sql` (or introduce numbered migrations before the first production data exists).
