import { sql, Row } from "./db";

type Tx = any; // postgres.js transaction handle (same loose typing as payments/process.ts)

/**
 * Activates the app for the customer of a license created / edited / revoked by staff in the admin.
 * The product is "owned" through an ENTITLEMENT (My Products, purchase-gated downloads, access link), so every license
 * gets one that mirrors it: active license → active entitlement; revoked / expired license → the same; the entitlement ends
 * when the license ends (limited → expires_at, subscription → the subscription's period end).
 *
 * Linking to an account: only to an account whose email is VERIFIED (same rule as everywhere else: an unverified
 * sign-up must not be able to claim someone else's license by typing their email). Without such an account the
 * entitlement is matched by email and appears as soon as the customer verifies that address.
 */
export async function syncLicenseEntitlement(licenseId: string): Promise<{ activated: boolean; accountLinked: boolean } | null> {
  return sql.begin(async (tx: Tx) => {
    const [l] = await tx<Row[]>`SELECT * FROM licenses WHERE id = ${licenseId} FOR UPDATE`;
    if (!l || !l.email) return null;
    const email = String(l.email).trim();

    let validUntil: Date | null = null;
    if (l.license_type === "limited") validUntil = l.expires_at;
    else if (l.license_type === "subscription") {
      const [s] = l.subscription_id ? await tx<Row[]>`SELECT current_period_end FROM subscriptions WHERE id = ${l.subscription_id}` : [];
      validUntil = s?.current_period_end ?? l.expires_at ?? null;
    }
    const ended = validUntil && +new Date(validUntil) <= Date.now();
    const status: "active" | "revoked" | "expired" = l.status !== "active" ? l.status : ended && l.license_type === "limited" ? "expired" : "active";

    const [u] = await tx<Row[]>`SELECT id FROM users WHERE lower(email) = lower(${email}) AND email_verified_at IS NOT NULL LIMIT 1`;
    const uid: string | null = u?.id ?? null;

    const [ex] = l.entitlement_id ? await tx<Row[]>`SELECT id, order_id FROM entitlements WHERE id = ${l.entitlement_id}` : [];
    if (ex && ex.order_id) {
      // paid entitlement: only follow the license's status / end date (never rewrite whose purchase it is)
      await tx`UPDATE entitlements SET status = ${status}, valid_until = ${validUntil}, user_id = COALESCE(user_id, ${uid}) WHERE id = ${ex.id}`;
    } else if (ex) {
      await tx`UPDATE entitlements SET email = ${email}, product_id = ${l.product_id}, user_id = ${uid}, subscription_id = ${l.subscription_id ?? null}, status = ${status}, valid_until = ${validUntil} WHERE id = ${ex.id}`;
    } else {
      const [e] = await tx<Row[]>`INSERT INTO entitlements (user_id, email, product_id, subscription_id, status, valid_until)
        VALUES (${uid}, ${email}, ${l.product_id}, ${l.subscription_id ?? null}, ${status}, ${validUntil}) RETURNING id`;
      await tx`UPDATE licenses SET entitlement_id = ${e.id} WHERE id = ${licenseId}`;
    }
    if (!ex || !ex.order_id) await tx`UPDATE licenses SET user_id = ${uid} WHERE id = ${licenseId}`;
    return { activated: status === "active", accountLinked: !!uid };
  }) as Promise<{ activated: boolean; accountLinked: boolean } | null>;
}
