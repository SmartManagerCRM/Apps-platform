# Open items — things only you can provide or decide
1. ~~Production cutover~~ **Done 2026-12-11** (`PRODUCTION.md`). Remaining go-live items: change the admin password, rotate the Neon password and `APP_SECRET`, enable payments.
2. **Cloudflare token** with Zone:Read + DNS:Edit (current one returns "Invalid access token") to inspect the zone before any change.
3. **Payment provider** choice + account; webhook secret env var; checkout URLs and **prices** per product (none are published; plans are created in Admin → Pricing).
4. ~~Email~~ **Done 2026-12-11:** production sends through Resend with a dedicated sending-only key (verified domain `smartmanager.me`). Staging intentionally has no key (dev outbox).
5. **Legal text:** the six legal pages are now complete standard-form documents (EN/FR/AR) that describe what the platform actually does. They state Tunisian governing law (an assumption from the Tunisia contact details) and no company registration number, address or refund-window figure, because none was supplied. **Have counsel review them** and add the legal entity details, registration number and any specific refund period/retention terms.
6. **Google sign-in** (optional): OAuth client ID/secret. **Turnstile** keys (optional).
7. **Product facts:** screenshots/media, real feature claims for the "coming soon" products, trial/pricing statements (the AI Agent site mentions a 7-day trial; it is deliberately **not** repeated on the corporate site until you confirm).
8. **Arabic/French review** by a native speaker (machine-quality drafts).
9. Downloads: upload packages in Admin → Downloads. APK/AAB uploads are intentionally blocked; link Android apps to their Google Play listing.
