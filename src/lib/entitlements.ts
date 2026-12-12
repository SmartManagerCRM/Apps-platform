import { sql, Row } from "./db";
import type { SessionUser } from "./session";

/** Ownership match: by account, or by purchase email — but email matches only count once the account email is verified. */
const owner = (u: SessionUser, col = "e") =>
  u.emailVerified ? sql`(${sql.unsafe(col)}.user_id = ${u.id} OR lower(${sql.unsafe(col)}.email) = lower(${u.email}))` : sql`${sql.unsafe(col)}.user_id = ${u.id}`;

/** A license is usable when it is active AND, by type:
 *  lifetime → always · limited → until expires_at · subscription → while its subscription is active
 *  (falls back to expires_at when no subscription record is linked yet). Alias must be `l`. */
const licenseUsable = sql`l.status = 'active' AND (
  l.license_type = 'lifetime'
  OR (l.license_type = 'limited' AND l.expires_at > now())
  OR (l.license_type = 'subscription' AND (CASE WHEN l.subscription_id IS NOT NULL
        THEN EXISTS (SELECT 1 FROM subscriptions s WHERE s.id = l.subscription_id AND s.status = 'active' AND (s.current_period_end IS NULL OR s.current_period_end > now()))
        ELSE (l.expires_at IS NULL OR l.expires_at > now()) END)))`;

const activeEnt = sql`e.status = 'active' AND (e.valid_until IS NULL OR e.valid_until > now())`;

export async function hasProductEntitlement(u: SessionUser, productId: string): Promise<boolean> {
  const [r] = await sql`SELECT 1 FROM entitlements e WHERE e.product_id = ${productId} AND ${activeEnt} AND ${owner(u)} LIMIT 1`;
  return !!r;
}

export async function hasActiveLicense(u: SessionUser, productId: string): Promise<boolean> {
  const verified = u.emailVerified;
  const [r] = await sql`SELECT 1 FROM licenses l WHERE l.product_id = ${productId} AND ${licenseUsable}
    AND (l.user_id = ${u.id} ${verified ? sql`OR lower(l.email) = lower(${u.email})` : sql``}) LIMIT 1`;
  return !!r;
}

export async function ownedProducts(u: SessionUser): Promise<Row[]> {
  return sql<Row[]>`SELECT DISTINCT ON (p.id) p.id, p.slug, p.translations, p.external_url, p.icon_key, p.accent, e.access_url, e.valid_until, e.created_at
    FROM entitlements e JOIN products p ON p.id = e.product_id WHERE ${activeEnt} AND ${owner(u)} ORDER BY p.id, e.created_at DESC`;
}

export async function myOrders(u: SessionUser): Promise<Row[]> {
  const v = u.emailVerified;
  return sql<Row[]>`SELECT o.*, p.translations AS ptr, pl.billing_interval FROM orders o LEFT JOIN products p ON p.id = o.product_id LEFT JOIN pricing_plans pl ON pl.id = o.plan_id
    WHERE o.user_id = ${u.id} ${v ? sql`OR lower(o.email) = lower(${u.email})` : sql``} ORDER BY o.created_at DESC LIMIT 100`;
}

export async function mySubscriptions(u: SessionUser): Promise<Row[]> {
  const v = u.emailVerified;
  return sql<Row[]>`SELECT s.*, p.translations AS ptr, pl.translations AS pltr FROM subscriptions s LEFT JOIN products p ON p.id = s.product_id LEFT JOIN pricing_plans pl ON pl.id = s.plan_id
    WHERE s.user_id = ${u.id} ${v ? sql`OR lower(s.email) = lower(${u.email})` : sql``} ORDER BY s.created_at DESC`;
}

export async function myLicenses(u: SessionUser): Promise<Row[]> {
  const v = u.emailVerified;
  const rows = await sql<Row[]>`SELECT l.*, p.translations AS ptr FROM licenses l JOIN products p ON p.id = l.product_id
    WHERE l.user_id = ${u.id} ${v ? sql`OR lower(l.email) = lower(${u.email})` : sql``} ORDER BY l.created_at DESC`;
  if (!rows.length) return rows;
  const acts = await sql<Row[]>`SELECT * FROM license_activations WHERE license_id IN ${sql(rows.map((r) => r.id))} ORDER BY activated_at`;
  return rows.map((r) => ({ ...r, activations: acts.filter((a) => a.license_id === r.id) }));
}

/** Downloads the user may fetch right now (public + entitled purchase + licensed). */
export async function myDownloads(u: SessionUser): Promise<Row[]> {
  return sql<Row[]>`
    SELECT dv.*, d.access, d.translations AS dtr, d.product_id, p.translations AS ptr
    FROM download_versions dv JOIN downloads d ON d.id = dv.download_id JOIN products p ON p.id = d.product_id
    WHERE dv.published AND d.published AND (
      d.access = 'public'
      OR (d.access = 'purchase' AND EXISTS (SELECT 1 FROM entitlements e WHERE e.product_id = d.product_id AND ${activeEnt} AND ${owner(u)}))
      OR (d.access = 'license' AND EXISTS (SELECT 1 FROM licenses l WHERE l.product_id = d.product_id AND ${licenseUsable}
            AND (l.user_id = ${u.id} ${u.emailVerified ? sql`OR lower(l.email) = lower(${u.email})` : sql``}))))
    ORDER BY dv.release_date DESC`;
}

export async function myDownloadHistory(u: SessionUser): Promise<Row[]> {
  return sql<Row[]>`SELECT l.*, dv.version, dv.os, dv.file_name, p.translations AS ptr FROM download_logs l
    LEFT JOIN download_versions dv ON dv.id = l.version_id LEFT JOIN downloads d ON d.id = dv.download_id LEFT JOIN products p ON p.id = d.product_id
    WHERE l.user_id = ${u.id} ORDER BY l.created_at DESC LIMIT 25`;
}
