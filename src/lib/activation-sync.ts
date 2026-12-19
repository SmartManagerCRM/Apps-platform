import { sql, Row } from "./db";

/**
 * Unlocks the INSTALLABLE app for the customer of a license created / edited / revoked in the admin, by granting (or revoking)
 * a manual entitlement in the apps activation service — the same thing a verified payment does there.
 *
 * Needs ACTIVATION_API_URL and a WRITE-capable admin token in ACTIVATION_ADMIN_TOKEN (the read-only website token used by the
 * App users page cannot grant anything, by design). Without it the license is still saved and the admin is told the app was not unlocked.
 * A product takes part only when it has an "App activation product ID" (e.g. smartmanager.installments).
 */
export type ActivationResult = { state: "synced" | "revoked" | "not_configured" | "skipped" | "failed"; detail?: string };

export const activationWriteConfigured = () => Boolean(process.env.ACTIVATION_API_URL && process.env.ACTIVATION_ADMIN_TOKEN);

async function call(path: string, body: unknown): Promise<{ status: number; json: any }> {
  const base = (process.env.ACTIVATION_API_URL ?? "").replace(/\/$/, "");
  const res = await fetch(`${base}/admin/api${path}`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(10000),
    headers: { authorization: `Bearer ${process.env.ACTIVATION_ADMIN_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

export async function syncLicenseToActivation(licenseId: string): Promise<ActivationResult> {
  const [l] = await sql<Row[]>`SELECT l.*, p.activation_product_id, p.cta_mode FROM licenses l JOIN products p ON p.id = l.product_id WHERE l.id = ${licenseId}`;
  // An installable product (download button) without an activation product ID cannot unlock its app: say so instead of staying silent.
  if (l && !l.activation_product_id && l.cta_mode === "download") return { state: "skipped", detail: "no_mapping" };
  if (!l || !l.activation_product_id || !l.email) return { state: "skipped" };
  const save = (state: string) => sql`UPDATE licenses SET activation_sync = ${state} WHERE id = ${licenseId}`;
  if (!activationWriteConfigured()) { await save("not_configured"); return { state: "not_configured" }; }

  try {
    // desired access
    let until: Date | null = null;
    if (l.license_type === "limited") until = l.expires_at;
    else if (l.license_type === "subscription") {
      const [s] = l.subscription_id ? await sql<Row[]>`SELECT current_period_end FROM subscriptions WHERE id = ${l.subscription_id}` : [];
      until = s?.current_period_end ?? l.expires_at ?? null;
    }
    const wantActive = l.status === "active" && !(until && +new Date(until) <= Date.now() && l.license_type !== "lifetime");

    // any previous grant made for this license is ended first (so edits never leave a stale or duplicate entitlement behind)
    if (l.activation_entitlement_id) {
      const r = await call(`/entitlements/${encodeURIComponent(l.activation_entitlement_id)}/revoke`, { note: `Website license ${l.id}: updated` });
      if (r.status !== 200 && r.status !== 404) throw new Error(`revoke ${r.status} ${r.json?.error ?? ""}`.trim());
    }
    if (!wantActive) { await sql`UPDATE licenses SET activation_entitlement_id = NULL WHERE id = ${licenseId}`; await save("revoked"); return { state: "revoked" }; }

    const body: Record<string, unknown> = { email: String(l.email).trim().toLowerCase(), productId: l.activation_product_id, note: `Website license ${l.id}` };
    if (l.license_type === "lifetime" || !until) body.mode = "lifetime"; else { body.mode = "until"; body.until = new Date(until).toISOString(); }
    const g = await call("/grant", body);
    if (g.status !== 200 || !g.json?.entitlementId) throw new Error(`grant ${g.status} ${g.json?.error ?? ""}`.trim());
    await sql`UPDATE licenses SET activation_entitlement_id = ${String(g.json.entitlementId)} WHERE id = ${licenseId}`;
    await save("synced");
    return { state: "synced" };
  } catch (e: any) {
    const detail = String(e?.message ?? e).slice(0, 120);
    await save(`failed: ${detail}`);
    return { state: "failed", detail };
  }
}
