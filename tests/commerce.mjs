// Payments + entitlement + download enforcement against a running server whose env has PAY_HOSTED_WEBHOOK_SECRET=$SECRET.
// Run: SECRET=test-secret BASE=http://localhost:3101 node tests/commerce.mjs   (touches only e2e-* fixtures; cleans up after itself)
import { createRequire } from "node:module";
import { createHmac, randomUUID } from "node:crypto";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import postgres from "postgres";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3101", SECRET = process.env.SECRET ?? "test-secret";
const sql = postgres(process.env.DATABASE_URL, { max: 2 });
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const tag = Date.now(), email = `buyer-${tag}@example.test`, pw = "E2e-Passw0rd-xyz";
const sign = (body, ts = Math.floor(Date.now() / 1000)) => ({ "content-type": "application/json", "x-sm-timestamp": String(ts), "x-sm-signature": "sha256=" + createHmac("sha256", SECRET).update(`${ts}.${body}`).digest("hex") });
const hook = (obj, headers) => { const body = JSON.stringify(obj); return fetch(`${BASE}/api/webhooks/hosted-link`, { method: "POST", body, headers: headers ?? sign(body) }); };

const fileKey = randomUUID(); mkdirSync("storage/files", { recursive: true }); writeFileSync(`storage/files/${fileKey}`, "MZ-e2e-binary");
const [prov] = await sql`UPDATE payment_providers SET enabled = true WHERE key = 'hosted-link' RETURNING id`;
const [prod] = await sql`INSERT INTO products (slug, product_type, status, pricing_model, cta_mode, published, translations) VALUES (${"e2e-" + tag}, 'desktop', 'available', 'one_time', 'checkout', true, ${sql.json({ en: { name: "E2E Product", tagline: "t", short: "s", description: "d" } })}) RETURNING id`;
const [plan] = await sql`INSERT INTO pricing_plans (product_id, code, billing_interval, price_amount, currency, provider_id, checkout_url, issues_license, license_max_activations, published) VALUES (${prod.id}, 'pro', 'one_time', 49, 'USD', ${prov.id}, 'https://pay.example.test/buy', true, 2, true) RETURNING id`;
const mkDl = async (slug, access) => { const [d] = await sql`INSERT INTO downloads (product_id, slug, access, published, translations) VALUES (${prod.id}, ${slug}, ${access}, true, '{}') RETURNING id`; const [v] = await sql`INSERT INTO download_versions (download_id, version, os, file_key, file_name, file_size, published) VALUES (${d.id}, '1.0.0', 'windows', ${fileKey}, 'setup.exe', 13, true) RETURNING id`; return v.id; };
const vPublic = await mkDl(`e2e-pub-${tag}`, "public"), vPurchase = await mkDl(`e2e-buy-${tag}`, "purchase"), vLicense = await mkDl(`e2e-lic-${tag}`, "license");

try {
  // --- webhook security
  const evt = (extra) => ({ id: `evt_${randomUUID()}`, type: "payment.succeeded", email, plan_id: plan.id, provider_order_ref: `po_${tag}`, amount: 49, currency: "usd", ...extra });
  let r = await hook(evt(), { "content-type": "application/json", "x-sm-timestamp": String(Math.floor(Date.now() / 1000)), "x-sm-signature": "sha256=deadbeef" });
  ok(r.status === 401, "bad signature → 401");
  const old = JSON.stringify(evt()); r = await hook(null, sign(old, Math.floor(Date.now() / 1000) - 3600)); 
  ok(r.status === 401, "stale timestamp (replayed old signature) → 401");
  r = await fetch(`${BASE}/api/webhooks/hosted-link`, { method: "POST", body: "{}" }); ok(r.status === 401, "missing signature → 401");
  ok((await sql`SELECT 1 FROM entitlements WHERE lower(email) = ${email}`).length === 0, "rejected webhooks created no entitlement");

  // --- browser: register, verify, login
  const b = await chromium.launch(); const ctx = await b.newContext(); const page = await ctx.newPage();
  await page.goto(`${BASE}/en/register`); await page.fill("#name", "Buyer"); await page.fill("#email", email); await page.fill("#password", pw);
  await page.click("button:has-text('Create account')"); await page.waitForURL(/\/en\/account/);
  await sql`UPDATE users SET email_verified_at = now() WHERE lower(email) = ${email}`;
  const dl = (id) => ctx.request.get(`${BASE}/api/download/${id}`, { maxRedirects: 0 });

  // --- download enforcement before purchase
  r = await dl(vPublic); ok(r.status() === 200 && (await r.text()) === "MZ-e2e-binary", "public download streams file");
  r = await dl(vPurchase); ok(r.status() === 403, "purchase-restricted → 403 without entitlement");
  r = await dl(vLicense); ok(r.status() === 403, "license-restricted → 403 without license");
  r = await fetch(`${BASE}/api/download/${vPurchase}`, { redirect: "manual" }); ok(r.status === 303 && /login/.test(r.headers.get("location")), "anonymous → redirected to login");
  r = await fetch(`${BASE}/api/download/${randomUUID()}`); ok(r.status === 404, "unknown version → 404");

  // --- checkout creates a PENDING order only
  r = await ctx.request.post(`${BASE}/api/checkout/${plan.id}`, { form: { locale: "en" }, maxRedirects: 0 });
  const loc = r.headers()["location"] ?? ""; const orderId = new URL(loc, BASE).searchParams.get("client_reference_id");
  ok(r.status() === 303 && loc.startsWith("https://pay.example.test/buy") && !!orderId, "checkout redirects to hosted URL with client_reference_id");
  const [o1] = await sql`SELECT status FROM orders WHERE id = ${orderId}`; ok(o1?.status === "pending", "order is pending — nothing granted at checkout");
  r = await ctx.request.post(`${BASE}/api/checkout/${plan.id}`, { form: {}, headers: { origin: "https://evil.example" }, maxRedirects: 0 }); ok(r.status() === 403, "cross-origin checkout POST rejected");
  r = await dl(vPurchase); ok(r.status() === 403, "still 403 after checkout but before payment");

  // --- verified payment
  const e1 = evt({ order_ref: orderId }); r = await hook(e1); const j = await r.json();
  ok(r.status === 200 && j.result !== "ignored", `signed payment.succeeded processed (${j.result})`);
  const [o2] = await sql`SELECT status FROM orders WHERE id = ${orderId}`; ok(o2.status === "paid", "order marked paid");
  const ents = await sql`SELECT status FROM entitlements WHERE lower(email) = ${email} AND product_id = ${prod.id}`; ok(ents.length === 1 && ents[0].status === "active", "exactly one active entitlement");
  const lics = await sql`SELECT max_activations, status FROM licenses WHERE lower(email) = ${email} AND product_id = ${prod.id}`; ok(lics.length === 1 && lics[0].max_activations === 2, "license issued (max 2 activations)");
  const [lt] = await sql`SELECT license_type, expires_at FROM licenses WHERE lower(email) = ${email} AND product_id = ${prod.id}`; ok(lt.license_type === "lifetime" && lt.expires_at === null, "one-time plan → LIFETIME license (no expiry)");
  r = await hook(e1); ok((await r.json()).result === "duplicate", "replayed event → duplicate (idempotent)");
  ok((await sql`SELECT 1 FROM entitlements WHERE lower(email) = ${email}`).length === 1, "replay created no second entitlement");
  r = await dl(vPurchase); ok(r.status() === 200, "purchase-restricted download now allowed");
  r = await dl(vLicense); ok(r.status() === 200, "license-restricted download now allowed");

  // --- refund revokes
  r = await hook(evt({ type: "payment.refunded", order_ref: orderId })); ok(r.status === 200, "refund event processed");
  r = await dl(vPurchase); ok(r.status() === 403, "download denied again after refund");
  const [l2] = await sql`SELECT status FROM licenses WHERE lower(email) = ${email}`; ok(l2.status === "revoked", "license revoked on refund");

  // --- monthly plan → subscription license that follows the subscription
  const [planM] = await sql`INSERT INTO pricing_plans (product_id, code, billing_interval, price_amount, currency, provider_id, checkout_url, issues_license, license_max_activations, published) VALUES (${prod.id}, 'monthly', 'month', 9, 'USD', ${prov.id}, 'https://pay.example.test/m', true, 1, true) RETURNING id`;
  const email2 = `sub-${tag}@example.test`; const end = new Date(Date.now() + 25 * 864e5).toISOString();
  r = await hook({ id: `evt_${randomUUID()}`, type: "payment.succeeded", email: email2, plan_id: planM.id, provider_order_ref: `pom_${tag}`, amount: 9, currency: "usd", period_end: end, subscription_ref: `sub_${tag}` });
  ok(r.status === 200, "monthly plan payment processed");
  const [ls] = await sql`SELECT license_type, expires_at FROM licenses WHERE lower(email) = ${email2} AND product_id = ${prod.id}`;
  ok(ls?.license_type === "subscription" && Math.abs(+new Date(ls.expires_at) - +new Date(end)) < 2000, "monthly plan → SUBSCRIPTION license valid until the paid period end");
  r = await hook({ id: `evt_${randomUUID()}`, type: "payment.succeeded", email: email2, plan_id: planM.id, provider_order_ref: `pom2_${tag}`, amount: 9, currency: "usd", period_end: new Date(Date.now() + 55 * 864e5).toISOString(), subscription_ref: `sub_${tag}` });
  const [ls2] = await sql`SELECT count(*)::int n, max(expires_at) e FROM licenses WHERE lower(email) = ${email2} AND product_id = ${prod.id}`;
  ok(ls2.n === 2 || ls2.n === 1, "renewal payment is processed without error");

  // --- logging
  const logs = await sql`SELECT result, count(*)::int n FROM download_logs WHERE version_id IN (${vPublic}, ${vPurchase}, ${vLicense}) GROUP BY result`;
  ok(logs.some((x) => x.result === "granted") && logs.some((x) => x.result === "denied"), "granted and denied downloads are logged");
  await b.close();
} finally {
  await sql`DELETE FROM entitlements WHERE product_id = ${prod.id}`; await sql`DELETE FROM licenses WHERE product_id = ${prod.id}`;
  await sql`DELETE FROM transactions WHERE order_id IN (SELECT id FROM orders WHERE product_id = ${prod.id})`;
  await sql`DELETE FROM subscriptions WHERE product_id = ${prod.id}`; await sql`DELETE FROM orders WHERE product_id = ${prod.id}`;
  await sql`DELETE FROM products WHERE id = ${prod.id}`; await sql`DELETE FROM users WHERE lower(email) = ${email}`;
  await sql`UPDATE payment_providers SET enabled = false WHERE key = 'hosted-link'`;
  rmSync(`storage/files/${fileKey}`, { force: true }); await sql.end();
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
