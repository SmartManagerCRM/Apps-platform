# Open items — things only you can provide or decide
1. **Go-ahead for the production DNS cutover** (apex + `www` → the Hostinger Node.js site). Staging (`staging.smartmanager.me`) is live; production and DNS are untouched. A production Neon database and a production Hostinger site/env still need to be created.
2. **Cloudflare token** with Zone:Read + DNS:Edit (current one returns "Invalid access token") to inspect the zone before any change.
3. **Payment provider** choice + account; webhook secret env var; checkout URLs and **prices** per product (none are published; plans are created in Admin → Pricing).
4. **Email:** Resend API key + verified `smartmanager.me` sending domain (production sends no email without it).
5. **Legal text:** the Terms, Privacy, Refund, Subscription, Cookie and License pages are **drafts with `[CONFIRM]` markers**. Company registration number, legal entity/address, governing law, refund window and data-retention terms were not invented — supply them and have counsel review.
6. **Google sign-in** (optional): OAuth client ID/secret. **Turnstile** keys (optional).
7. **Product facts:** screenshots/media, real feature claims for the "coming soon" products, trial/pricing statements (the AI Agent site mentions a 7-day trial; it is deliberately **not** repeated on the corporate site until you confirm).
8. **Arabic/French review** by a native speaker (machine-quality drafts).
9. Downloads: upload packages in Admin → Downloads. APK/AAB uploads are intentionally blocked; link Android apps to their Google Play listing.
