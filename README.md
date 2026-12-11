# SmartManager – corporate website, software marketplace & customer portal

Next.js 15 (App Router) · TypeScript · Tailwind · PostgreSQL (raw SQL via `postgres`) · EN / FR / AR (full RTL).

> **Status:** built and tested locally; **staging is live** at https://staging.smartmanager.me (see `docs/STAGING.md`). **Production is not deployed** and no production DNS was changed — see `docs/ARCHITECTURE-AND-DEPLOYMENT.md` for the cutover plan. `docs/OPEN-ITEMS.md` lists everything that needs a real value from you (payment provider, email key, legal text, prices…).

## Quick start (development)
```bash
cp .env.example .env            # fill APP_SECRET (openssl rand -hex 32), DATABASE_URL, BOOTSTRAP_ADMIN_*
npm install
npm run db:migrate              # idempotent schema (db/schema.sql)
npm run db:seed                 # categories, 5 products, FAQ, About + legal drafts, bootstrap super admin, payment provider (disabled)
npm run dev                     # http://localhost:3000  → redirects to /en
```
Admin: `/admin` (English only). Customer area: `/{en|fr|ar}/account` (optional accounts).

## Scripts
| Script | Purpose |
|---|---|
| `npm run build` / `npm run start:prod` | production build (standalone output) / run it |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | i18n key-parity unit tests |
| `npm run test:e2e` (load `.env` first: `set -a; . ./.env; set +a`) | Playwright flows against a running server: auth, contact, catalog, admin RBAC, upload validation, SEO/overflow/links |
| `npm run test:commerce` | signed-webhook → entitlement → protected download, refund revocation (needs a server started with `PAY_HOSTED_WEBHOOK_SECRET=test-secret`) |
| `tests/smoke-remote.mjs` | Browser-only smoke test for a deployed URL (`BASE=… ADMIN_EMAIL=… ADMIN_PASSWORD=…`) |
| `npm run db:backup` | `pg_dump` + uploaded files with retention (`scripts/backup.sh`) |

## Layout
- `src/app/(site)/[locale]/…` public site + customer account · `src/app/(admin)/admin/…` admin (RBAC) · `src/app/api/…` checkout, webhooks, downloads, upload, health.
- `src/lib/i18n/{en,fr,ar}.ts` UI strings (typed, parity-tested) · product/FAQ/page content is stored translated `{en,fr,ar}` in the DB and editable in admin.
- `src/lib/payments/` provider abstraction (`PaymentAdapter`), `process.ts` (idempotent event → order/entitlement/license).
- `db/schema.sql`, `db/seed.ts`, `db/content/*` · `scripts/backup.sh` · `docs/`.

## Docs
`docs/ARCHITECTURE-AND-DEPLOYMENT.md` · `docs/ENVIRONMENT.md` · `docs/PAYMENTS.md` · `docs/DATABASE.md` · `docs/OPERATIONS.md` · `docs/OPEN-ITEMS.md`
