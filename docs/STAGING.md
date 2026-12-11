# Staging environment (live)

| | |
|---|---|
| URL | https://staging.smartmanager.me (separate Hostinger add-on Node.js site on the existing plan; no other site was touched) |
| Runtime | Hostinger Node.js 22, Next.js standalone output, `APP_ENV=staging` (robots.txt = `Disallow: /`) |
| Database | Neon Postgres 17 (project `smartmanager-website-staging`, `eu-central-1`, database `smartmanager_staging`) — **separate from production** |
| Email | Not configured (no `RESEND_API_KEY`): nothing is sent; messages go to the server-side dev outbox |
| Payments | No provider enabled (the `hosted-link` row is seeded disabled) |
| Source | Deployed from a `git archive` of branch `claude/friendly-hopper-6k4gm8` (no GitHub connection needed) |

## Redeploy
1. `git archive --format=tar.gz -o staging-src.tar.gz HEAD` (committed files only — never includes `.env`).
2. Upload it to the site's `public_html` (Hostinger file API / hPanel File Manager).
3. Start a Node.js build: app type `next`, Node 22, build script `build`, output `.next`, source = that archive. The platform runs `npm install && npm run build`, publishes the standalone server and restarts it.

## Environment variables set on the staging site
`NODE_ENV=production`, `APP_ENV=staging`, `SITE_URL`, `DATABASE_URL`, `APP_SECRET`, `STORAGE_DIR` (absolute path outside `public_html`), `MAX_UPLOAD_MB`, `CONTACT_INBOX`. Changing them restarts the app; `NEXT_PUBLIC_*` values need a rebuild.

## Hostinger-specific findings (all fixed in code)
- **`NODE_ENV=production` skips devDependencies during `npm install`** → anything `next build` needs (TypeScript, Tailwind, PostCSS, `@types/*`) is a regular dependency. Only `tsx` (CLI scripts) is a devDependency; use `npm install --include=dev` to run `db:migrate`/`db:seed` on a server.
- **The build runs with no `DATABASE_URL`.** The lazy DB proxy uses an inert placeholder only during `next build`; at runtime a missing URL is a hard error.
- **Hostinger's edge 404s browser requests for chunk files whose path contains `[locale]`** (curl got 200, Chromium 404, so hydration silently broke). `next.config.mjs` now emits client chunk names without brackets/parentheses.
- `robots.txt` is rendered per request (it depends on `APP_ENV`/`SITE_URL`).
- Port 5432 egress may be blocked from some build/CI sandboxes: Neon's HTTPS SQL endpoint was used to apply `db/schema.sql` and the seed data from such a sandbox. The running site uses a normal Postgres connection from Hostinger.

## Verification (run against the live staging URL)
- `tests/seo-layout.mjs`: 349/349 (3 locales × 16 pages: 200, meta, hreflang, one `<h1>`, `lang`/`dir`, alt text, no horizontal overflow on a 360px viewport, security headers, JSON-LD, sitemap, internal link crawl).
- `tests/smoke-remote.mjs`: 20/20 (client-side catalog filter, RTL, mobile menu, contact form stored, admin sign-in and all modules, anonymous admin redirect, checkout/webhook/download guards, no page errors or failed static assets).
- Not run on staging: registration/verification/reset (needs an email provider), webhook→entitlement→download (needs a configured provider; covered locally by `tests/commerce.mjs`), admin upload to persistent storage on Hostinger.

## Before production
Rotate the Neon role password and `APP_SECRET`, change the bootstrap admin password, configure Resend and a real payment provider, confirm legal text, then follow the cutover plan in `ARCHITECTURE-AND-DEPLOYMENT.md` (apex/`www` only; keep email records and other subdomains).
