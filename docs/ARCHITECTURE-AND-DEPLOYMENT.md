# Architecture & deployment proposal

## 1. What was inspected (read-only — nothing was changed)
| System | Finding |
|---|---|
| GitHub `smartmanagercrm/apps-platform` | Empty repository (no commits) — nothing to overwrite. |
| Hostinger | `smartmanager.me` is currently a **Hostinger Website Builder** site showing a "coming soon" page. The Website Builder **cannot run Next.js/Node**. The same hosting plan also runs Node.js/other add-on sites: `ai-agent`, `e-commerce`, `selected-items`, `projects`, `loyalty`, `salescrm`, `clinic`, `business` (subdomains of smartmanager.me). |
| Cloudflare | Workers API reachable (existing workers such as `smartmanager-marketplace-hub`, `smartmanager-license-hub-api`, `smartmanager-api` + others). The **zones/DNS API returned "Invalid access token"**, so DNS records and the zone's current origin could **not** be inspected. |
| AI Agent | `https://ai-agent.smartmanager.me/` is an independent product with its own platform/console. **It is linked, never rebuilt or proxied**, and needs no SmartManager account. |

## 2. Constraints honoured
- No existing app/site was modified; no DNS changed; nothing deployed. No second origin is configured for `smartmanager.me`.
- Corporate site is independent of the AI Agent and other SaaS backends (separate DB, no shared runtime).
- Secrets only in environment variables (see `ENVIRONMENT.md`); `.env` is git-ignored.

## 3. Runtime architecture
```
Visitor ─▶ Cloudflare (DNS, TLS, WAF, cache static assets) ─▶ ONE origin: Node.js server (Next.js standalone) ─▶ PostgreSQL
                                                                         └─▶ private file storage (STORAGE_DIR, outside web root)
                                                                         └─▶ Resend (email) · payment provider (hosted checkout + signed webhooks)
```
Needs: Node 20+/22, PostgreSQL 14+, a persistent disk for `STORAGE_DIR`, outbound HTTPS.

## 4. Hosting options
**Decision (confirmed): Option B** — Node.js on the existing Hostinger plan + managed Postgres (Neon). Staging is live; see `STAGING.md`. The original options table is kept below for reference.
The Builder plan cannot host this app, so one of these is required **before** touching DNS:

| Option | Fits | Notes |
|---|---|---|
| **A. Hostinger VPS** (or Cloud plan with Node.js + PostgreSQL) | Recommended | Single origin, local Postgres, persistent disk, cron backups, you keep the Hostinger relationship. Run with systemd/PM2 behind Nginx or Cloudflare Tunnel. |
| **B. Hostinger Node.js web app on the existing plan** | Possible | Hostinger shared Node.js hosting offers **MySQL**, not PostgreSQL → the app would need a managed external Postgres (Neon/Supabase) and a persistent-storage check for downloads. Only viable if you accept an external DB. |
| **C. Cloudflare Workers/Pages (OpenNext) + managed Postgres + R2** | Possible | Requires an adapter and replacing filesystem storage with R2; larger change than A. |

Whatever is chosen: create **staging** (`staging.smartmanager.me`, `APP_ENV=staging`, noindex, separate DB/secrets) and **production** (`APP_ENV=production`) as separate instances.

## 5. Build & run
```bash
npm ci && npm run db:migrate && npm run build      # postbuild copies static assets into .next/standalone
APP_ENV=production NODE_ENV=production PORT=3000 HOSTNAME=127.0.0.1 npm run start:prod
npm run db:seed    # first deploy only (needs BOOTSTRAP_ADMIN_*; refuses weak passwords in production). Remove those vars afterwards.
```
Health: `GET /api/health` → `{"ok":true}`. `robots.txt` is `Disallow: /` unless `APP_ENV=production`.

## 6. Cutover plan (NOT executed — requires your confirmation)
1. Pick the hosting option; provision staging; deploy; run `npm run test:e2e` against it.
2. Provide a valid Cloudflare token with Zone:Read + DNS:Edit (the current one is invalid) so current records can be inspected.
3. Record current DNS for `smartmanager.me`/`www`; **do not touch** `ai-agent.`, `clinic.`, `loyalty.`, etc.
4. Lower TTL, then point **only** the apex and `www` to the new single origin (remove the Website Builder origin so there is never two). Cloudflare SSL mode **Full (strict)**; enable Always-HTTPS, HSTS only after verification.
5. Smoke-test production; keep the old record values documented for instant rollback.

## 7. Cloudflare settings to apply at cutover
SSL Full (strict) · Always Use HTTPS · cache static (`/_next/static/*`, `/media/*`, images) · **bypass cache** for `/api/*`, `/admin*`, `/*/account*`, `/api/download/*` · WAF managed rules + rate-limit rules for `/api/auth*`, `/*/login`, `/admin/login` · optional Turnstile on contact/register (set both Turnstile env vars) · forward `CF-Connecting-IP` (the app uses it for hashed rate-limit keys).
