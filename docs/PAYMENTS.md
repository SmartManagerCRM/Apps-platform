# Payments
**No payment is simulated and no provider is active.** Access (entitlement / subscription / license) is granted only by a **signature-verified** provider webhook, never by the success page or the browser.

Flow: plan "Buy" → `POST /api/checkout/{planId}` (origin-checked, rate-limited) → creates a **pending** order → 303 to the provider's hosted checkout (`client_reference_id` = our order id) → provider calls `POST /api/webhooks/{provider}` → signature verified → `processEvent()` (single DB transaction, idempotent on provider+event id) → order paid, entitlement/subscription/license created. Refund/cancel/expiry events revoke access.

## Built-in adapter `hosted-link`
Provider row is seeded **disabled**; secret env var name `PAY_HOSTED_WEBHOOK_SECRET`. Enable in Admin → Payments after setting the env var.
- Headers: `x-sm-timestamp` (unix seconds, ±5 min) and `x-sm-signature: sha256=<hex HMAC-SHA256 of "${timestamp}.${rawBody}">`.
- Body: `{ "id": "<unique event id>", "type": "payment.succeeded|payment.failed|payment.refunded|subscription.active|subscription.updated|subscription.past_due|subscription.cancelled|subscription.expired", "order_ref": "<our order id>", "email": "...", "plan_id": "<pricing plan id>", "provider_order_ref": "...", "subscription_ref": "...", "amount": 49, "currency": "USD", "period_end": "ISO date", "cancel_at_period_end": false, "manage_url": "https://…", "receipt_url": "https://…" }`
- A plan needs: provider, an `https` checkout URL, published flag; `issues_license` + `license_max_activations` for license products.

## Adding a real provider (Stripe, Paddle, Lemon Squeezy, Dodo, Paymob/Flouci…)
Implement `PaymentAdapter` (`src/lib/payments/types.ts`: `createCheckoutUrl`, `verifyWebhook`, `parseEvent` → `NormalizedEvent`), register it in `registry.ts`, add a `payment_providers` row, set its secret env var. `process.ts` needs no change. Tested locally: bad/missing/stale signature → 401, valid → processed, replay → duplicate, refund → revoked (`npm run test:commerce`). **Not tested against any live provider** (none configured).
