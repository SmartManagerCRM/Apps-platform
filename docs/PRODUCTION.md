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
