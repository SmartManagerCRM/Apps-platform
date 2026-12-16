/**
 * Read-only client for the SmartManager Installments activation service (the app's trial / sign-in / payments backend).
 * It only READS the user list and statistics with a read-only token; nothing here can change a customer's access.
 * Configure ACTIVATION_API_URL (e.g. https://smartmanager-activation.smartmanagers.workers.dev) and ACTIVATION_API_TOKEN.
 */
export type AppUser = {
  installationId: string; productId: string; platform: string | null; appVersion: string | null; firstSeen: number; lastSeen: number;
  customerId: string | null; email: string | null; emailVerified: boolean; trialStartedAt: number | null; trialExpiresAt: number | null;
  lifetime: boolean; status: "paid" | "trial" | "trial_expired";
};
export type AppStats = {
  installations: number; signedIn: number; newToday: number; new7d: number; active7d: number; trialsRunning: number; paidCustomers: number; paymentsSucceeded: number;
};
export type AppUsersResult =
  | { ok: true; total: number; users: AppUser[]; stats: AppStats | null }
  | { ok: false; reason: "not_configured" | "unauthorized" | "unavailable" };

export const APP_USER_FILTERS = ["all", "trial", "expired", "paid", "signedin"] as const;
export type AppUserFilter = (typeof APP_USER_FILTERS)[number];
export const APP_USERS_PAGE = 25;

export function activationConfigured(): boolean {
  return Boolean(process.env.ACTIVATION_API_URL && process.env.ACTIVATION_API_TOKEN);
}

async function call<T>(path: string): Promise<{ status: number; body?: T }> {
  const base = (process.env.ACTIVATION_API_URL ?? "").replace(/\/$/, "");
  const res = await fetch(base + path, {
    headers: { authorization: `Bearer ${process.env.ACTIVATION_API_TOKEN}` },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  return { status: res.status, body: res.ok ? ((await res.json()) as T) : undefined };
}

export async function loadAppUsers(opts: { filter: AppUserFilter; q: string; page: number }): Promise<AppUsersResult> {
  if (!activationConfigured()) return { ok: false, reason: "not_configured" };
  try {
    const qs = new URLSearchParams({ limit: String(APP_USERS_PAGE), offset: String(Math.max(0, opts.page - 1) * APP_USERS_PAGE), filter: opts.filter });
    if (opts.q.trim().length >= 2) qs.set("q", opts.q.trim());
    const [users, stats] = await Promise.all([call<{ total: number; users: AppUser[] }>(`/admin/api/users?${qs}`), call<AppStats>("/admin/api/stats")]);
    if (users.status === 401 || users.status === 403) return { ok: false, reason: "unauthorized" };
    if (!users.body) return { ok: false, reason: "unavailable" };
    return { ok: true, total: users.body.total, users: users.body.users, stats: stats.body ?? null };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
