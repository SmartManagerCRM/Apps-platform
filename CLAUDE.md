# SmartManager apps platform: standing rules

## Every app added to the website must be connected to the apps activation service
A license issued by hand in **Admin → Licenses** (or a verified payment) must unlock the installable app and show on **both** of the app's pages: **Account & plan** and **License**. This applies to all existing apps and to every app added from now on.

When adding an app:
1. The app's product must exist in the activation service (`smartmanager.<app>`).
2. Website product: set **App activation product ID** (it is filled in automatically for products whose main button is *Download*, and checked against the service when saved).
3. The app itself must use the activation service for its trial / paid status and show that status on its Account & plan page **and** its License page, refreshing when they open and via a "Refresh license status" button (patterns: `Installments` Android app → `AccessRuntime` + `AccountPlanSection` + `AccountPlanSummary`; `Loyalty` app → `accessRuntime.ts` + `AccountPage` + `LicensePage`).
4. Verify end to end: `tests/license-app-activation.mjs` (website → service calls) and the app's own access tests.
5. Release the app (a `[release]` commit on the app repo) so the website's download link serves the new build.

Details: `docs/ENVIRONMENT.md` ("Unlocking the installable app when a license is created in the admin").

## Other standing rules
- Never commit secrets (API keys, tokens, DB credentials). Do not simulate payments: access is granted only by a verified provider event or an admin action that is audited.
- Do not mention "Millennium Leaders" anywhere. Do not invent companies, certifications, offices, reviews or customer numbers.
- Develop on the branch assigned to the session; do not open pull requests unless asked.
