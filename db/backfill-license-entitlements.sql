-- One-off, idempotent: licenses created in the admin before "creating a license activates the app" have no entitlement.
-- Gives each of them one, mirroring the license (status / expiry), linked to an account only when its email is verified.
WITH todo AS (
  SELECT l.id AS lid, gen_random_uuid() AS eid, trim(l.email) AS email, l.product_id, l.subscription_id,
         CASE WHEN l.status <> 'active' THEN l.status WHEN l.license_type = 'limited' AND l.expires_at <= now() THEN 'expired' ELSE 'active' END AS st,
         CASE l.license_type WHEN 'limited' THEN l.expires_at
              WHEN 'subscription' THEN COALESCE((SELECT s.current_period_end FROM subscriptions s WHERE s.id = l.subscription_id), l.expires_at)
              ELSE NULL END AS vu,
         (SELECT u.id FROM users u WHERE lower(u.email) = lower(trim(l.email)) AND u.email_verified_at IS NOT NULL LIMIT 1) AS uid
  FROM licenses l WHERE l.entitlement_id IS NULL AND l.email IS NOT NULL AND trim(l.email) <> ''
), ins AS (
  INSERT INTO entitlements (id, user_id, email, product_id, subscription_id, status, valid_until)
  SELECT eid, uid, email, product_id, subscription_id, st, vu FROM todo RETURNING id
)
UPDATE licenses l SET entitlement_id = t.eid, user_id = t.uid FROM todo t WHERE l.id = t.lid
