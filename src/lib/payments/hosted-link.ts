import { createHmac } from "node:crypto";
import { safeEqual } from "../crypto";
import type { CheckoutContext, NormalizedEvent, NormalizedEventType, PaymentAdapter } from "./types";

const TYPES: NormalizedEventType[] = ["payment.succeeded", "payment.failed", "payment.refunded", "subscription.active", "subscription.updated", "subscription.past_due", "subscription.cancelled", "subscription.expired"];

/**
 * Generic hosted-checkout adapter.
 *  - Checkout: redirects to the plan's https hosted checkout URL and appends `client_reference_id` (our order id)
 *    and `prefilled_email` (compatible with Stripe Payment Links and many hosted checkouts).
 *  - Webhook: JSON in the normalized format, signed with HMAC-SHA256 over `${timestamp}.${body}`
 *    headers: x-sm-timestamp (unix seconds, ±5 min) and x-sm-signature ("sha256=<hex>").
 * Provider-specific adapters (Merchant of Record services etc.) implement the same interface and are registered in registry.ts.
 */
export const hostedLink: PaymentAdapter = {
  key: "hosted-link",
  label: "Hosted checkout (signed webhook)",

  async createCheckoutUrl(ctx: CheckoutContext) {
    const base = ctx.plan.checkoutUrl;
    if (!base || !/^https:\/\//i.test(base)) throw new Error("Plan has no https checkout URL");
    const u = new URL(base);
    u.searchParams.set("client_reference_id", ctx.orderId);
    if (ctx.email) u.searchParams.set("prefilled_email", ctx.email);
    return u.toString();
  },

  verifyWebhook(rawBody, headers, secret) {
    const ts = Number(headers.get("x-sm-timestamp"));
    const sig = headers.get("x-sm-signature") ?? "";
    if (!secret || !ts || Math.abs(Date.now() / 1000 - ts) > 300) return false;
    const expected = "sha256=" + createHmac("sha256", secret).update(`${ts}.${rawBody}`).digest("hex");
    return safeEqual(sig, expected);
  },

  parseEvent(rawBody) {
    let j: any;
    try { j = JSON.parse(rawBody); } catch { return null; }
    if (!j || typeof j.id !== "string" || !TYPES.includes(j.type)) return null;
    const s = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    const ev: NormalizedEvent = {
      eventId: j.id, type: j.type, orderRef: s(j.order_ref), providerOrderRef: s(j.provider_order_ref), subscriptionRef: s(j.subscription_ref),
      email: s(j.email)?.toLowerCase(), planId: s(j.plan_id), productSlug: s(j.product_slug), planCode: s(j.plan_code),
      amount: typeof j.amount === "number" ? j.amount : undefined, currency: s(j.currency)?.toUpperCase(),
      periodEnd: s(j.period_end), cancelAtPeriodEnd: j.cancel_at_period_end === true,
      manageUrl: s(j.manage_url) && /^https:\/\//.test(j.manage_url) ? j.manage_url : undefined,
      receiptUrl: s(j.receipt_url) && /^https:\/\//.test(j.receipt_url) ? j.receipt_url : undefined, raw: j,
    };
    return ev;
  },
};
