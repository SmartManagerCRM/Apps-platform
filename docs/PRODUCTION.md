# Production (live): https://smartmanager.me

| | |
|---|---|
| Site | Separate Hostinger add-on Node.js site `smartmanager.me` on the existing plan (same account/plan as the other subdomains; none of them were modified) |
| Runtime | Node.js 22, Next.js standalone, `APP_ENV=production` (indexable; sitemap at `/sitemap.xml`) |
| Database | Neon Postgres 17, project `smartmanager-website-production` (`eu-central-1`), database `smartmanager`, role `smartmanager_app` — separate from staging |
| DNS | Hostinger-managed zone. Creating the site updated the apex `@` ALIAS to the site's CDN target automatically. **MX, SPF, DKIM (Hostinger Mail + Resend), DMARC and all other subdomain records were untouched.** Pre-change zone: `docs/dns-backup-2026-12-11.json` |
| Email | **Configured (2026-12-11):** Resend, sending-only API key `SmartManager Website (production, sending only)` restricted to the verified `smartmanager.me` domain; From `SmartManager <no-reply@smartmanager.me>`; contact-form notifications go to `support@smartmanager.me`. Verified live: verification email delivered; contact notification queued. |
| Payments | **Not configured yet** (see `OPEN-ITEMS.md`) |

## Cutover record (2026-12-11)
1. Staging tested first (`STAGING.md`). 2. Production Neon DB created; schema + final content applied over HTTPS. 3. Hostinger site for the apex created (Builder site had already been removed by the owner). 4. Env vars set (same names as staging; production values; new `APP_SECRET`). 5. Source archive built and published. 6. Verified live: `tests/seo-layout.mjs` 349/349 and `tests/smoke-remote.mjs` 20/20 against https://smartmanager.me; AI Agent, clinic and staging sites still respond.

## Rollback
- Fast: re-publish a previous build in hPanel → Node.js → deployments (versions are kept), or redeploy a previous commit's `git archive`.
- DNS: restore records from `docs/dns-backup-2026-12-11.json` (apex was ALIAS → `connect.hostinger.com.` + `smartmanager.me.cdn.hstgr.net.`).

## Updating content / code
- Code: `git archive` of the release commit → upload to the site's `public_html` → start a Node.js build (see `STAGING.md`).
- Content edits: Admin → Products / Pages / Legal pages / FAQ (no redeploy). To re-apply the shipped text to an existing DB: `DATABASE_URL=… npx tsx db/sync-content-http.ts` (overwrites admin edits).

## Immediately after go-live checklist
- Change the bootstrap admin password; create named staff accounts; remove shared credentials.
- Rotate the Neon role password and `APP_SECRET` (both appeared in operator tooling output during setup).
- Email is configured (see above). To rotate the Resend key: create a new sending-only key for `smartmanager.me`, update `RESEND_API_KEY` in the site's Node.js environment variables (re-send the full set), then revoke the old key.
- Configure a payment provider and publish plans in Admin → Pricing; set Cloudflare in front only after the zone token is fixed (see `ARCHITECTURE-AND-DEPLOYMENT.md` §7).
- Schedule `scripts/backup.sh` equivalent for Neon (use Neon branching/snapshots or scheduled `pg_dump` from a host with port 5432 access).

## Performance model (since 2026-12-12)
- Public pages are **ISR-cached (60 s)** (`s-maxage=60, stale-while-revalidate`): a visitor gets the cached page instantly; the database is only touched when a page is regenerated in the background (this also hides Neon free-tier wake-ups). Measured TTFB on production: ~0.12–0.41 s (before: 0.25–1.2 s, spikes ≈2.5 s).
- **Admin edits and the cache:** an admin save clears the cache of the server process that handled it. Hostinger appears to run several processes, so other visitors may still see the previous version for up to ~60 seconds (the `revalidate` window) after saving.
- Cached: home, products, product pages, AI/SaaS pages, About, Contact, FAQ, legal pages. **Never cached** (always `private, no-store`): account area, login/register/reset/verify, admin, all `/api/*`.
- **Admin edits purge the cache immediately** (products, pages, FAQ, pricing, downloads, contact settings, UI strings); anything changed directly in the database appears within 5 minutes.
- Two things silently made every page uncacheable and must stay as they are: `not-found.tsx` must remain a *client* component (a server not-found calling `headers()` forces all pages dynamic), and the middleware must not set cookies on public pages (the language is remembered client-side by `LangMemory`).
- Check after any deploy: `curl -sI https://smartmanager.me/en | grep -i -E "cache-control|x-nextjs-cache"` → second request must show `x-nextjs-cache: HIT`.

## AI assistant
The chat window on the home / AI pages is a working assistant (`/api/assistant`). It answers from the site's own published products and FAQs (EN/FR/AR), offers quick actions (order / book / information), supports voice input where the browser allows it, and says so when it has no answer. It uses **no external AI service or API key**; knowledge is cached for 5 minutes. Rate limit: 30 messages/minute per visitor.

## Tests you can run any time
`tests/interactions.mjs` (assistant, dashboard preview, Notify me — 30 checks), `tests/click-audit.mjs` (every link and clickable element), `tests/seo-layout.mjs`, `tests/smoke-remote.mjs` — all accept `BASE=https://smartmanager.me`.

## Product prices (Admin → Products)
The product form has a **Prices** card that follows the *Pricing model*: subscription → monthly and/or annual price; one-time → one price; lifetime → one price; free / contact → no price (the site shows "Free" / "Contact for pricing"). Prices are written into the product's standard plans (`monthly`, `annual`, `one-time`, `lifetime`) in `pricing_plans`, so the same data drives product cards, the product page pricing section, the Applications / SaaS pages, search-engine structured data (Offer) and the assistant. Emptying a price unpublishes that plan (it is not deleted); plans with other codes and every checkout link / provider / feature setting are never touched. Checkout links and provider settings stay in **Admin → Pricing**. Prices are for display; the payment provider charges its own price. Amounts accept up to 2 decimals (`19.99`, `1,299.50`); currency is a 3-letter ISO code.

## Licenses created in the admin activate the app

Creating (or editing) a license in **Admin → Licenses** gives the customer access to the app straight away, the same as a verified payment does:

- A matching **entitlement** is created and linked to the license. The app then shows in the customer's **My Products**, and downloads restricted to purchasers/licensed customers work.
- It follows the license: **revoked / expired** license → the app is withdrawn; **limited-time** → access ends on the expiry date; **subscription** → ends with the subscription period; changing the license email or product moves the entitlement; setting a revoked license back to *active* re-activates it.
- It is linked to an account only when that account's email is **verified**. Otherwise it is matched by email and appears as soon as the customer signs in with that verified address.
- `db/backfill-license-entitlements.sql` (idempotent) gives the same to licenses created before this change; it has already been applied to staging and production.
