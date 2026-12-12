# Enabling Google sign-in and Cloudflare Turnstile (production)

Both features are **fully built, tested and deployed** but stay dormant (no button / no widget) until you add their keys, which only your Google and Cloudflare accounts can create. No redeploy is needed: they are read at runtime. Check status any time in **Admin → Settings → "Sign-in & security integrations"**.

## 1. Google sign-in
1. Google Cloud Console → *APIs & Services* → **OAuth consent screen**: user type *External*, app name `SmartManager`, support email `support@smartmanager.me`, authorized domain `smartmanager.me`, scopes `openid`, `email`, `profile`. Publish the app (move it out of "Testing" or only test users can sign in).
2. *Credentials* → **Create credentials → OAuth client ID** → type **Web application**:
   - Authorized JavaScript origins: `https://smartmanager.me`
   - Authorized redirect URIs: `https://smartmanager.me/api/auth/google/callback` (add `https://staging.smartmanager.me/api/auth/google/callback` to also test on staging)
3. In hPanel → *smartmanager.me* → **Node.js → Environment variables**, add:
   - `GOOGLE_CLIENT_ID` = the client ID
   - `GOOGLE_CLIENT_SECRET` = the client secret
   Save (the app restarts). The "Continue with Google" button then appears on the sign-in and registration pages.
- Security rules already enforced: random `state` (CSRF), exact redirect URI, ID token audience/issuer/expiry checked, **only Google-verified emails** accepted, suspended accounts refused, an existing password account with the same verified email is linked (never duplicated).

## 2. Cloudflare Turnstile (sign-in, admin sign-in, contact form)
1. Cloudflare dashboard → **Turnstile → Add widget**: name `SmartManager`, hostnames `smartmanager.me` (and `staging.smartmanager.me`), mode **Managed**. Copy the **site key** and **secret key**.
2. In hPanel add:
   - `TURNSTILE_SITE_KEY` = site key
   - `TURNSTILE_SECRET_KEY` = secret key
3. Sign-in (customer **and** admin) and the contact form now require the check; the server verifies the token with Cloudflare and refuses requests without a valid one (fails closed if Cloudflare cannot be reached).
- Staging already runs with Cloudflare's official **test keys** (always pass), which is how the integration was verified end to end.

> **Important:** the Hostinger API call that sets environment variables *replaces the whole set*. Variables you add in hPanel are kept as long as nobody re-sends the full list through the API — if I (or any tool) update variables via the API later, include these four.

## Testing after you add the keys
`BASE=https://smartmanager.me node tests/interactions.mjs` and the sign-in pages: the Turnstile box should appear on `/en/login` and `/admin/login`; "Continue with Google" should open Google's account chooser and return you to `/en/account`.
