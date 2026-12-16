/**
 * Read-only client for the SmartManager apps activation service (trial / sign-in / payments backend of the installable apps).
 * It only READS user, customer and payment lists with a read-only token; nothing here can change a customer's access.
 * Configure ACTIVATION_API_URL (e.g. https://smartmanager-activation.smartmanagers.workers.dev) and ACTIVATION_API_TOKEN.
 */
export type AppUser = {
  installationId: string; productId: string; productName: string | null; platform: string | null; appVersion: string | null; firstSeen: number; lastSeen: number;
  customerId: string | null; email: string | null; emailVerified: boolean; trialStartedAt: number | null; trialExpiresAt: number | null;
  lifetime: boolean; status: "paid" | "trial" | "trial_expired";
};
export type AppStats = {
  product: string | null; installations: number; signedIn: number; newToday: number; new7d: number; active7d: number; trialsRunning: number; paidCustomers: number; paymentsSucceeded: number;
  byProduct: { id: string; name: string | null; users: number; signedIn: number }[];
};
export type AppProduct = { id: string; name: string; active: boolean };
export type AppCustomer = {
  id: string; email: string; emailVerified: boolean; createdAt: number; lastLoginAt: number | null;
  products: { productId: string; productName: string | null; devices: number; lastSeen: number | null; status: "paid" | "trial" | "trial_expired" | "signed_in"; entitlement: string | null }[];
};
export type AppPayment = {
  id: string; createdAt: number; status: "pending" | "succeeded" | "failed" | "refunded"; amountMinor: number | null; currency: string | null; provider: string;
  providerPaymentId: string | null; email: string; planName: string; planType: string; productId: string; productName: string | null;
};
export type Failure = { ok: false; reason: "not_configured" | "unauthorized" | "unavailable" };
export type Loaded<T> = ({ ok: true } & T) | Failure;

export const APP_USER_FILTERS = ["all", "trial", "expired", "paid", "signedin"] as const;
export type AppUserFilter = (typeof APP_USER_FILTERS)[number];
export const APP_PAGE = 25;
/** @deprecated kept for existing imports */
export const APP_USERS_PAGE = APP_PAGE;

export function activationConfigured(): boolean {
  return Boolean(process.env.ACTIVATION_API_URL && process.env.ACTIVATION_API_TOKEN);
}

async function call<T>(path: string): Promise<{ status: number; body?: T }> {
  const base = (process.env.ACTIVATION_API_URL ?? "").replace(/\/$/, "");
  const res = await fetch(base + path, { headers: { authorization: `Bearer ${process.env.ACTIVATION_API_TOKEN}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  return { status: res.status, body: res.ok ? ((await res.json()) as T) : undefined };
}

async function guarded<T>(fn: () => Promise<Loaded<T>>): Promise<Loaded<T>> {
  if (!activationConfigured()) return { ok: false, reason: "not_configured" };
  try { return await fn(); } catch { return { ok: false, reason: "unavailable" }; }
}
const authFail = (...s: number[]) => s.some((x) => x === 401 || x === 403);
const qs = (o: Record<string, string | number | undefined>) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
const offset = (page: number) => Math.max(0, page - 1) * APP_PAGE;

export function loadAppProducts(): Promise<Loaded<{ products: AppProduct[] }>> {
  return guarded<{ products: AppProduct[] }>(async () => {
    const r = await call<{ products: AppProduct[] }>("/admin/api/products");
    if (authFail(r.status)) return { ok: false, reason: "unauthorized" };
    return r.body ? { ok: true, products: r.body.products } : { ok: false, reason: "unavailable" };
  });
}

export function loadAppUsers(o: { filter: AppUserFilter; q: string; page: number; product?: string }): Promise<Loaded<{ total: number; users: AppUser[]; stats: AppStats | null }>> {
  return guarded<{ total: number; users: AppUser[]; stats: AppStats | null }>(async () => {
    const [users, stats] = await Promise.all([
      call<{ total: number; users: AppUser[] }>(`/admin/api/users?${qs({ limit: APP_PAGE, offset: offset(o.page), filter: o.filter, product: o.product, q: o.q.trim().length >= 2 ? o.q.trim() : undefined })}`),
      call<AppStats>(`/admin/api/stats?${qs({ product: o.product })}`),
    ]);
    if (authFail(users.status)) return { ok: false, reason: "unauthorized" };
    if (!users.body) return { ok: false, reason: "unavailable" };
    return { ok: true, total: users.body.total, users: users.body.users, stats: stats.body ?? null };
  });
}

export function loadAppCustomers(o: { q: string; page: number; product?: string }): Promise<Loaded<{ total: number; customers: AppCustomer[] }>> {
  return guarded<{ total: number; customers: AppCustomer[] }>(async () => {
    const r = await call<{ total: number; customers: AppCustomer[] }>(`/admin/api/customers?${qs({ limit: APP_PAGE, offset: offset(o.page), product: o.product, q: o.q.trim().length >= 2 ? o.q.trim() : undefined })}`);
    if (authFail(r.status)) return { ok: false, reason: "unauthorized" };
    return r.body ? { ok: true, total: r.body.total, customers: r.body.customers } : { ok: false, reason: "unavailable" };
  });
}

export function loadAppPayments(o: { status?: string; page: number; product?: string }): Promise<Loaded<{ total: number; payments: AppPayment[]; revenue: { productId: string; currency: string; totalMinor: number; payments: number }[] }>> {
  return guarded<{ total: number; payments: AppPayment[]; revenue: { productId: string; currency: string; totalMinor: number; payments: number }[] }>(async () => {
    const r = await call<{ total: number; payments: AppPayment[]; revenue: { productId: string; currency: string; totalMinor: number; payments: number }[] }>(`/admin/api/payments?${qs({ limit: APP_PAGE, offset: offset(o.page), product: o.product, status: o.status })}`);
    if (authFail(r.status)) return { ok: false, reason: "unauthorized" };
    return r.body ? { ok: true, total: r.body.total, payments: r.body.payments, revenue: r.body.revenue } : { ok: false, reason: "unavailable" };
  });
}
