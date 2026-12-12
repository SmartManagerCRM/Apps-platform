import { sql, Row } from "../db";
import { generateLicenseKey } from "../crypto";
import type { NormalizedEvent } from "./types";

type Tx = any;
export type ProcessResult = "processed" | "duplicate" | "ignored";

const MONTH = (d: Date, n: number) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };

async function resolvePlan(tx: Tx, ev: NormalizedEvent, order?: Row): Promise<Row | null> {
  const id = ev.planId ?? order?.plan_id;
  if (id && /^[0-9a-f-]{36}$/i.test(id)) { const [p] = await tx`SELECT * FROM pricing_plans WHERE id = ${id}`; if (p) return p; }
  if (ev.productSlug && ev.planCode) {
    const [p] = await tx`SELECT pl.* FROM pricing_plans pl JOIN products pr ON pr.id = pl.product_id WHERE pr.slug = ${ev.productSlug} AND pl.code = ${ev.planCode}`;
    if (p) return p;
  }
  return null;
}

async function linkUser(tx: Tx, email?: string | null): Promise<string | null> {
  if (!email) return null;
  const [u] = await tx`SELECT id FROM users WHERE lower(email) = lower(${email}) AND email_verified_at IS NOT NULL AND status = 'active'`;
  return u?.id ?? null;
}

async function ensureLicense(tx: Tx, plan: Row, ent: Row, userId: string | null, email: string | null) {
  if (!plan.issues_license) return;
  // Monthly/annual plans → subscription license (follows the subscription); one-time/lifetime plans → lifetime license.
  const subscription = plan.billing_interval === "month" || plan.billing_interval === "year";
  const type = subscription ? "subscription" : "lifetime";
  const [ex] = await tx`SELECT id FROM licenses WHERE entitlement_id = ${ent.id}`;
  if (ex) {
    if (subscription) await tx`UPDATE licenses SET expires_at = ${ent.valid_until}, subscription_id = COALESCE(subscription_id, ${ent.subscription_id ?? null}) WHERE id = ${ex.id}`;
    return;
  }
  await tx`INSERT INTO licenses (user_id, email, product_id, entitlement_id, license_key, max_activations, license_type, subscription_id, expires_at)
           VALUES (${userId}, ${email}, ${plan.product_id}, ${ent.id}, ${generateLicenseKey()}, ${plan.license_max_activations}, ${type}, ${subscription ? (ent.subscription_id ?? null) : null}, ${subscription ? ent.valid_until : null})`;
}

/**
 * Applies a VERIFIED provider event. Entitlements are only ever created/changed here.
 * Runs in one transaction with an idempotency row, so provider retries are safe.
 */
export async function processEvent(providerId: string, ev: NormalizedEvent): Promise<ProcessResult> {
  return sql.begin(async (tx: Tx) => {
    const inserted = await tx`INSERT INTO transactions (provider_id, provider_event_id, event_type, amount, currency, payload)
      VALUES (${providerId}, ${ev.eventId}, ${ev.type}, ${ev.amount ?? null}, ${ev.currency ?? null}, ${tx.json(ev.raw as any)})
      ON CONFLICT (provider_id, provider_event_id) DO NOTHING RETURNING id`;
    if (!inserted.length) return "duplicate" as const;
    const txnId = inserted[0].id;

    // Locate order
    let order: Row | undefined;
    if (ev.orderRef && /^[0-9a-f-]{36}$/i.test(ev.orderRef)) [order] = await tx`SELECT * FROM orders WHERE id = ${ev.orderRef} FOR UPDATE`;
    if (!order && ev.providerOrderRef) [order] = await tx`SELECT * FROM orders WHERE provider_id = ${providerId} AND provider_order_ref = ${ev.providerOrderRef} FOR UPDATE`;

    const email = (ev.email ?? order?.email ?? null) as string | null;
    const periodEnd = ev.periodEnd && !isNaN(Date.parse(ev.periodEnd)) ? new Date(ev.periodEnd) : null;

    // ---------- payments ----------
    if (ev.type === "payment.succeeded") {
      const plan = await resolvePlan(tx, ev, order);
      if (!order) {
        if (!plan || !email) return "ignored" as const; // cannot attribute a payment we know nothing about
        [order] = await tx`INSERT INTO orders (email, product_id, plan_id, provider_id, provider_order_ref, status)
          VALUES (${email}, ${plan.product_id}, ${plan.id}, ${providerId}, ${ev.providerOrderRef ?? ev.eventId}, 'pending') RETURNING *`;
      }
      if (!order) return "ignored" as const;
      const userId = order.user_id ?? (await linkUser(tx, email));
      await tx`UPDATE orders SET status = 'paid', email = ${email ?? order.email}, user_id = ${userId}, provider_order_ref = COALESCE(provider_order_ref, ${ev.providerOrderRef ?? null}),
        amount = COALESCE(${ev.amount ?? null}, amount), currency = COALESCE(${ev.currency ?? null}, currency), receipt_url = COALESCE(${ev.receiptUrl ?? null}, receipt_url) WHERE id = ${order.id}`;
      await tx`UPDATE transactions SET order_id = ${order.id} WHERE id = ${txnId}`;
      const p = plan ?? (order.plan_id ? (await tx`SELECT * FROM pricing_plans WHERE id = ${order.plan_id}`)[0] : null);
      if (!p) return "processed" as const; // paid but no plan → admin can attach manually
      const interval = p.billing_interval as string;
      const validUntil = interval === "month" || interval === "year" ? (periodEnd ?? MONTH(new Date(), interval === "month" ? 1 : 12)) : null;
      let [ent] = await tx`SELECT * FROM entitlements WHERE order_id = ${order.id}`;
      if (!ent) [ent] = await tx`INSERT INTO entitlements (user_id, email, product_id, order_id, status, valid_until) VALUES (${userId}, ${order.email}, ${p.product_id}, ${order.id}, 'active', ${validUntil}) RETURNING *`;
      else [ent] = await tx`UPDATE entitlements SET status = 'active', valid_until = ${validUntil}, user_id = COALESCE(user_id, ${userId}) WHERE id = ${ent.id} RETURNING *`;
      await ensureLicense(tx, p, ent, userId, order.email);
      return "processed" as const;
    }

    if (ev.type === "payment.failed") {
      if (order && order.status === "pending") await tx`UPDATE orders SET status = 'failed' WHERE id = ${order.id}`;
      if (order) await tx`UPDATE transactions SET order_id = ${order.id} WHERE id = ${txnId}`;
      return "processed" as const;
    }

    if (ev.type === "payment.refunded") {
      if (!order) return "ignored" as const;
      await tx`UPDATE orders SET status = 'refunded' WHERE id = ${order.id}`;
      await tx`UPDATE transactions SET order_id = ${order.id} WHERE id = ${txnId}`;
      const ents = await tx`UPDATE entitlements SET status = 'revoked' WHERE order_id = ${order.id} RETURNING id`;
      if (ents.length) await tx`UPDATE licenses SET status = 'revoked' WHERE entitlement_id IN ${tx(ents.map((e: Row) => e.id))}`;
      return "processed" as const;
    }

    // ---------- subscriptions ----------
    if (!ev.subscriptionRef) return "ignored" as const;
    let [sub] = await tx`SELECT * FROM subscriptions WHERE provider_id = ${providerId} AND provider_subscription_ref = ${ev.subscriptionRef} FOR UPDATE`;
    const plan = await resolvePlan(tx, ev, order ?? undefined) ?? (sub?.plan_id ? (await tx`SELECT * FROM pricing_plans WHERE id = ${sub.plan_id}`)[0] : null);
    if (!sub) {
      if (!plan || !(email ?? order?.email)) return "ignored" as const;
      const e = (email ?? order?.email) as string;
      [sub] = await tx`INSERT INTO subscriptions (user_id, email, product_id, plan_id, provider_id, provider_subscription_ref, status)
        VALUES (${order?.user_id ?? (await linkUser(tx, e))}, ${e}, ${plan.product_id}, ${plan.id}, ${providerId}, ${ev.subscriptionRef}, 'active') RETURNING *`;
    }
    const status = ({ "subscription.active": "active", "subscription.updated": sub.status, "subscription.past_due": "past_due", "subscription.cancelled": "cancelled", "subscription.expired": "expired" } as Record<string, string>)[ev.type];
    const cancelAtEnd = ev.type === "subscription.cancelled" ? true : ev.cancelAtPeriodEnd ?? sub.cancel_at_period_end;
    await tx`UPDATE subscriptions SET status = ${status}, current_period_end = COALESCE(${periodEnd}, current_period_end),
      cancel_at_period_end = ${cancelAtEnd}, manage_url = COALESCE(${ev.manageUrl ?? null}, manage_url), user_id = COALESCE(user_id, ${await linkUser(tx, sub.email)}) WHERE id = ${sub.id}`;
    [sub] = await tx`SELECT * FROM subscriptions WHERE id = ${sub.id}`;
    if (order) await tx`UPDATE transactions SET order_id = ${order.id} WHERE id = ${txnId}`;

    let [ent] = await tx`SELECT * FROM entitlements WHERE subscription_id = ${sub.id}`;
    const end: Date | null = sub.current_period_end ? new Date(sub.current_period_end) : null;
    const stillPaid = !!end && end > new Date();
    // active/past_due keep access to the end of the paid period; cancelled keeps it only until period end; expired ends now.
    const entStatus = status === "expired" ? "expired" : status === "cancelled" && !stillPaid ? "expired" : "active";
    if (!ent && entStatus === "active") {
      [ent] = await tx`INSERT INTO entitlements (user_id, email, product_id, subscription_id, status, valid_until) VALUES (${sub.user_id}, ${sub.email}, ${sub.product_id}, ${sub.id}, 'active', ${end}) RETURNING *`;
    } else if (ent) {
      [ent] = await tx`UPDATE entitlements SET status = ${entStatus}, valid_until = ${entStatus === "expired" ? new Date() : end}, user_id = COALESCE(user_id, ${sub.user_id}) WHERE id = ${ent.id} RETURNING *`;
    }
    if (ent && plan && entStatus === "active") await ensureLicense(tx, plan, ent, sub.user_id, sub.email);
    if (ent && entStatus === "expired") await tx`UPDATE licenses SET status = 'expired' WHERE entitlement_id = ${ent.id} AND status = 'active'`;
    return "processed" as const;
  }) as Promise<ProcessResult>;
}
