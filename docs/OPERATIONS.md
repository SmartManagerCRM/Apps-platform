# Operations
- **Backups:** `scripts/backup.sh` (pg_dump custom format + `files` archive, `KEEP_DAYS` retention, restore commands in the script). Schedule daily via cron and **copy off-server**. Test a restore on staging at least quarterly.
- **Updates:** `git pull && npm ci && npm run db:migrate && npm run build && restart`. Run `npm run typecheck && npm test` first; run `npm run test:e2e` against staging.
- **Monitoring:** uptime check on `/api/health`; review Admin → Audit and Messages; watch the server log for `[webhook] processing failed` (provider will retry) and `[mail]` warnings.
- **Admin accounts:** create staff in Admin → Users (Super Admin only). Roles: Super Admin (all), Content Manager (catalog/translations/pricing/downloads/FAQ/pages), Support Manager (customers/purchases/subscriptions/licenses/messages/downloads). Rotate the bootstrap password immediately.
- **Data requests:** customers can request deletion from Account → Settings; process from Admin → Customers.
- **Security:** keep `APP_SECRET`/provider secrets only in the host's environment; rotate on staff change; Cloudflare WAF + rate limits per `ARCHITECTURE-AND-DEPLOYMENT.md` §7.
