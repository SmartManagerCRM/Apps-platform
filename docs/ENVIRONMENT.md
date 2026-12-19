# Environment variables (per environment: development / staging / production)
Never commit real values. Use a separate secret set for each environment.

| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV`, `APP_ENV` | yes | `APP_ENV=production` enables indexing and disables the dev mail outbox. |
| `SITE_URL` | yes | Public origin, e.g. `https://smartmanager.me` (used for canonical, emails, CSRF origin check). |
| `DATABASE_URL` | yes | PostgreSQL connection string. |
| `APP_SECRET` | yes | 32+ random bytes hex (`openssl rand -hex 32`); HMAC for IP hashing etc. |
| `STORAGE_DIR`, `MAX_UPLOAD_MB` | yes | Private download storage (outside web root, persistent, backed up). |
| `RESEND_API_KEY`, `MAIL_FROM`, `CONTACT_INBOX` | production | Without a key production **does not send** mail (it logs a warning). Verify the sending domain in Resend. |
| `GOOGLE_CLIENT_ID/SECRET` | optional | Enables "Continue with Google". Redirect URI: `${SITE_URL}/api/auth/google/callback`. |
| `PAY_HOSTED_WEBHOOK_SECRET` (or the env name you set per provider) | to take payments | Provider webhook secret. A provider cannot be enabled in admin unless its env var is set. |
| `BOOTSTRAP_ADMIN_EMAIL/PASSWORD` | first seed only | Remove after the first super admin exists. |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | optional | Extra spam protection (public key is build-time). |

## App users page (SmartManager Installments activation service)
| Variable | Required | Meaning |
|---|---|---|
| `ACTIVATION_API_URL` | for `/admin/app-users` | Origin of the activation service, e.g. `https://smartmanager-activation.smartmanagers.workers.dev`. |
| `ACTIVATION_API_TOKEN` | for `/admin/app-users` | The **website read-only token** of that service (it can only read the user list and statistics; it cannot grant, suspend or change anything). Server-side only: never expose it to the browser. |

When either is missing, the page explains that the service is not connected and everything else on the site works as before.

## Unlocking the installable app when a license is created in the admin
| Variable | Required | Meaning |
|---|---|---|
| `ACTIVATION_API_URL` | yes (same as above) | Origin of the activation service. |
| `ACTIVATION_ADMIN_TOKEN` | to unlock apps | An **admin token of the activation service** (one of the tokens whose hash is in that service's `ADMIN_TOKENS`). Unlike the read-only token above it can grant and revoke access, so keep it server-side only and rotate it if it leaks. |

How it works: a product with an **App activation product ID** (Admin → Products, e.g. `smartmanager.installments`, `smartmanager.loyalty`) takes part. Saving a license for it in Admin → Licenses calls the service's `POST /admin/api/grant` (lifetime, or until the expiry date for limited-time licenses) for the customer's email; editing a license ends the previous grant and creates a new one; revoking a license (or setting it to revoked/expired) calls `…/entitlements/<id>/revoke`. The result is shown after saving and in the **App activation** column of the license list (`synced`, `revoked`, `failed: …`, `not_configured`). A failure never loses the license: save it again to retry.
Without `ACTIVATION_ADMIN_TOKEN` the license is still saved (and the website side is still activated); the admin is told the app was not unlocked. Payments made in the app are handled by the activation service itself.

### Adding a new installable app so admin licenses unlock it (checklist)
1. **Activation service:** the app's product must exist there (its product ID, e.g. `smartmanager.<app>`; the activation console / service lists them).
2. **Website:** Admin → Products → the app's product → **App activation product ID** = that ID (for a product whose main button is *Download* it is filled in automatically as `smartmanager.<slug>` when you save it, and checked against the service: you are told if it is not registered there yet). Nothing else to configure: every license created, edited or revoked in Admin → Licenses for that product is mirrored in the activation service automatically (the licenses list shows `synced`). A product with a download button but no ID is flagged when you save a license.
3. **The app itself** must read its status from the activation service and show it on **both** its Account & plan page and its License page: reuse the Installments pattern (`AccessRuntime`, `AccountPlanSection`, `AccountPlanSummary`; refresh on open and a "Refresh license status" button). A customer is matched by the e-mail they sign in with in the app.


## Promotions & Discounts (Marketing) - `ACTIVATION_PROMO_TOKEN`
The **Marketing > Promotions & Discounts** admin section (super admins only) manages the centralized promotions engine that lives in the apps activation service. It needs, besides `ACTIVATION_API_URL`, a second token:

| Variable | Purpose |
|---|---|
| `ACTIVATION_PROMO_TOKEN` | Token that can manage promotions in the activation service and **nothing else** (it is refused on users, customers, payments and licenses). Its SHA-256 is stored in the service as `WEBSITE_PROMO_TOKEN_HASH`. |

Set it in hPanel (Node.js app environment) and redeploy/restart. Without it the section shows "not connected". Never commit the token.
Rules, eligibility, the countdown, the discounted price (a single-use Dodo discount code created server-side) and redemption (only after a verified payment) are all decided in the activation service, not on this site.
