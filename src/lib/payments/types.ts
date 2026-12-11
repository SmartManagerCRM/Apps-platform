export type NormalizedEventType =
  | "payment.succeeded" | "payment.failed" | "payment.refunded"
  | "subscription.active" | "subscription.updated" | "subscription.past_due" | "subscription.cancelled" | "subscription.expired";

/** Provider-neutral event. Every adapter converts its provider's webhook into this shape. */
export type NormalizedEvent = {
  eventId: string;                 // unique per provider → idempotency key
  type: NormalizedEventType;
  orderRef?: string;               // OUR order id echoed back (client_reference_id)
  providerOrderRef?: string;       // provider's own order/payment id
  subscriptionRef?: string;        // provider's subscription id
  email?: string;
  planId?: string;                 // our pricing_plans.id (when the provider can echo it)
  productSlug?: string; planCode?: string;
  amount?: number; currency?: string;
  periodEnd?: string;              // ISO date: end of the paid period
  cancelAtPeriodEnd?: boolean;
  manageUrl?: string; receiptUrl?: string;
  raw: unknown;
};

export interface CheckoutContext {
  orderId: string; email?: string; successUrl: string; cancelUrl: string;
  plan: { id: string; code: string; checkoutUrl: string | null; providerProductRef: string | null };
}

export interface PaymentAdapter {
  key: string;
  label: string;
  /** Build the hosted-checkout redirect URL for a plan. Must never mark anything as paid. */
  createCheckoutUrl(ctx: CheckoutContext): Promise<string>;
  /** Verify authenticity of a webhook request. Must use a constant-time comparison. */
  verifyWebhook(rawBody: string, headers: Headers, secret: string): boolean;
  /** Convert the (already verified) body to a NormalizedEvent, or null if irrelevant. */
  parseEvent(rawBody: string): NormalizedEvent | null;
}
