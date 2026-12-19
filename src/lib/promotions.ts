/**
 * Client for the centralized promotions engine that lives in the SmartManager activation service (the same service that owns accounts,
 * trials, payments and licenses). This site is only the control panel: every rule (eligibility, countdown, price, redemption) is decided
 * and stored there. Server-side only. Needs ACTIVATION_API_URL and ACTIVATION_PROMO_TOKEN (a token that can manage promotions and nothing else).
 */
export type PromoStatus = "draft" | "scheduled" | "active" | "paused" | "expired" | "archived";
export type Promotion = {
  id: string; name: string; description: string; type: "percentage" | "fixed" | "price"; value: number; percent: number | null; currency: string | null;
  durationHours: number; trigger: string; eligibility: string; segment: string | null; startAt: number | null; endAt: number | null; countries: string[] | null;
  maxRedemptions: number | null; status: PromoStatus; effectiveStatus: PromoStatus; createdBy: string; createdAt: number; updatedAt: number;
  products?: { productId: string; planIds: string[] | null }[];
  counts?: { allocated: number; active: number; redeemed: number; expired: number };
};
export type Catalog = {
  products: { id: string; name: string; active: boolean; plans: { id: string; name: string; type: string; priceMinor: number; currency: string; active: boolean }[] }[];
  triggers: string[]; eligibilities: string[]; types: string[];
};
export type Overview = {
  total: number; byStatus: Record<PromoStatus, number>; eligibleCustomers: number; redeemed: number; conversionRate: number;
  discountedSalesMinorByCurrency: Record<string, number>; funnel: Funnel;
};
export type Funnel = { initiated: number; pending: number; succeeded: number; failed: number; expired: number; promotionExpiredWithoutPurchase: number };
export type AnalyticsRow = {
  group: string; allocated: number; active: number; expired: number; redeemed: number; conversionRate: number; avgHoursToPurchase: number | null; currency: string | null;
  regularValueMinor: number; discountMinor: number; revenueMinor: number; avgRevenuePerCustomerMinor: number;
};
export type Analytics = { groupBy: string; rows: AnalyticsRow[]; funnel: Funnel };
export type PromoEntitlement = { id: string; email: string; productId: string; status: string; activatedAt: number; expiresAt: number; redeemedAt: number | null };

export const GROUP_BY = ["promotion", "product", "country", "plan", "cohort", "activation_date"] as const;
export const TRIGGER_LABEL: Record<string, string> = {
  trial_activation: "First real business trial activation", registration: "Account registration", email_verified: "Email verification", admin: "Administrator-assigned", campaign: "Specific campaign (assigned)",
};
export const ELIGIBILITY_LABEL: Record<string, string> = { new: "New customers only", existing: "Existing customers", all: "All eligible customers", segment: "Selected segment" };

export const promotionsConfigured = () => Boolean(process.env.ACTIVATION_API_URL && process.env.ACTIVATION_PROMO_TOKEN);
export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

async function call(path: string, init?: { method?: string; body?: unknown }): Promise<Response> {
  const base = (process.env.ACTIVATION_API_URL ?? "").replace(/\/$/, "");
  return fetch(base + "/admin/api" + path, {
    method: init?.method ?? "GET", cache: "no-store", signal: AbortSignal.timeout(10_000),
    headers: { authorization: `Bearer ${process.env.ACTIVATION_PROMO_TOKEN}`, "content-type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
}
async function json<T>(path: string, init?: { method?: string; body?: unknown }): Promise<Result<{ data: T }>> {
  if (!promotionsConfigured()) return { ok: false, error: "not_configured" };
  try {
    const r = await call(path, init);
    const body = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) return { ok: false, error: "unauthorized" };
    return r.ok ? { ok: true, data: body as T } : { ok: false, error: String((body as { error?: string }).error ?? "unavailable") };
  } catch { return { ok: false, error: "unavailable" }; }
}

export const NOTICE: Record<string, string> = {
  not_configured: "The promotions service is not connected yet. Set ACTIVATION_API_URL and ACTIVATION_PROMO_TOKEN in the site's environment, then redeploy.",
  unauthorized: "The activation service refused the promotions token. Check ACTIVATION_PROMO_TOKEN.",
  unavailable: "The activation service could not be reached right now. Try again in a moment.",
  bad_name: "The promotion name needs at least 3 characters.", bad_value: "The discount value is not valid (percentage 0.01–100, or an amount above 0).", bad_currency: "Choose a 3-letter currency for fixed-amount and promotional-price promotions.",
  bad_duration: "The duration must be between 1 hour and 365 days.", bad_products: "Select at least one product.", bad_plans: "A selected plan does not belong to its product.", unknown_product: "A selected product is not connected to the activation service.",
  bad_dates: "The end date must be after the start date.", bad_countries: "Countries must be 2-letter ISO codes separated by commas (e.g. TN, DZ, MA).", bad_max: "The maximum number of redemptions must be a whole number of at least 1.",
  invalid_transition: "That action is not possible in the promotion's current status.", only_draft_editable: "Only a draft can change its discount, products or rules. Duplicate the promotion to start a new version; existing customers keep what they were given.",
  promotion_not_active: "The promotion must be active to assign it.", unknown_customer: "No customer with that e-mail has signed in yet.", not_found: "Not found.",
};
export const errText = (code: string) => NOTICE[code] ?? `Request refused (${code}).`;

export const loadCatalog = () => json<Catalog>("/promotions/catalog");
export const loadOverview = () => json<Overview>("/promotions/overview");
export const loadPromotions = () => json<{ promotions: Promotion[] }>("/promotions");
export const loadPromotion = (id: string) => json<{ promotion: Promotion; entitlements: PromoEntitlement[] }>(`/promotions/${encodeURIComponent(id)}`);
export const loadAnalytics = (q: Record<string, string>) => json<Analytics>("/promotions/analytics?" + new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString());
export const createPromotion = (b: unknown) => json<{ id: string }>("/promotions", { method: "POST", body: b });
export const updatePromotion = (id: string, b: unknown) => json<{ ok: true }>(`/promotions/${encodeURIComponent(id)}/update`, { method: "POST", body: b });
export const promotionAction = (id: string, action: string) => json<{ status: string }>(`/promotions/${encodeURIComponent(id)}/action`, { method: "POST", body: { action } });
export const duplicatePromotion = (id: string) => json<{ id: string }>(`/promotions/${encodeURIComponent(id)}/duplicate`, { method: "POST", body: {} });
export const assignPromotion = (id: string, email: string, productId?: string) => json<{ created: number }>(`/promotions/${encodeURIComponent(id)}/assign`, { method: "POST", body: { email, productId } });
export const cancelEntitlement = (id: string, note: string) => json<{ ok: true }>(`/promotion-entitlements/${encodeURIComponent(id)}/cancel`, { method: "POST", body: { note } });
export async function exportAnalyticsCsv(q: Record<string, string>): Promise<Response | null> {
  if (!promotionsConfigured()) return null;
  try { return await call("/promotions/analytics?" + new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)), format: "csv" }).toString()); } catch { return null; }
}

/** Website products (the existing product management) that have no counterpart in the activation service yet, so admins know why they cannot be selected. */
export const toActivationId = (slug: string) => slug.replace(/-/g, ".");
