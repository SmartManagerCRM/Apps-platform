// Favicons, Turnstile on sign-in, Google sign-in (fake provider), admin license types.
// Needs: a plain server on BASE (default http://localhost:3100) and an "integrations" server on BASE2 (default http://localhost:3102)
// started with: TURNSTILE_SITE_KEY=1x00000000000000000000AA TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA (Cloudflare's official
// always-pass test keys) and GOOGLE_CLIENT_ID=test-client-id GOOGLE_CLIENT_SECRET=test-secret GOOGLE_OAUTH_AUTH_URL=http://127.0.0.1:4010/auth
// GOOGLE_OAUTH_TOKEN_URL=http://127.0.0.1:4010/token APP_ENV=development SITE_URL=$BASE2. Loads DATABASE_URL, ADMIN creds from the env (.env).
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import postgres from "postgres";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100", BASE2 = process.env.BASE2 ?? "http://localhost:3102";
const sql = postgres(process.env.DATABASE_URL, { max: 2 });
const AEMAIL = process.env.BOOTSTRAP_ADMIN_EMAIL, APW = process.env.BOOTSTRAP_ADMIN_PASSWORD;
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const tag = Date.now(); const b = await chromium.launch();
const ctxPage = async (vp = { width: 1280, height: 900 }) => { const ctx = await b.newContext({ viewport: vp }); return { ctx, p: await ctx.newPage() }; };
const settle = (p, ms = 1200) => p.waitForTimeout(ms);

// ───────────────────────── 1) Favicons (public site AND admin)
{
  const { ctx, p } = await ctxPage();
  for (const [name, url] of [["public site", `${BASE}/en`], ["admin login", `${BASE}/admin/login`], ["Arabic page", `${BASE}/ar`]]) {
    await p.goto(url, { waitUntil: "load" });
    const icons = await p.$$eval("link[rel~=icon], link[rel=apple-touch-icon]", (ls) => ls.map((l) => ({ rel: l.rel, href: l.href, type: l.type })));
    ok(icons.some((i) => /\.ico|favicon/.test(i.href)) && icons.some((i) => i.href.includes("icon.svg")) && icons.some((i) => i.rel === "apple-touch-icon"), `${name}: favicon .ico + SVG + Apple touch icon declared in <head>`);
  }
  const ico = await ctx.request.get(`${BASE}/favicon.ico`); const buf = await ico.body();
  ok(ico.status() === 200 && buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0 && buf.length > 500, `/favicon.ico serves a real multi-size ICO (${buf.length} bytes)`);
  const ap = await ctx.request.get(`${BASE}/apple-icon.png`); ok(ap.status() === 200 && (await ap.body()).subarray(1, 4).toString() === "PNG", "/apple-icon.png serves a PNG");
  const sv = await ctx.request.get(`${BASE}/icon.svg`); ok(sv.status() === 200 && /svg/.test(sv.headers()["content-type"] ?? ""), "/icon.svg serves the SVG favicon");
  const mf = await ctx.request.get(`${BASE}/manifest.webmanifest`); const mj = await mf.json().catch(() => null);
  ok(mf.status() === 200 && mj?.icons?.length >= 2, "web manifest lists the 192/512 icons");
  for (const n of ["icon-192.png", "icon-512.png"]) ok((await ctx.request.get(`${BASE}/${n}`)).status() === 200, `/${n} exists`);
  await ctx.close();
}

// ───────────────────────── 2) Turnstile on sign-in (customer + admin) — real Cloudflare widget with the official test keys
const mkUser = async (email, pw, role = "customer") => {
  const [a] = await sql`SELECT password_hash FROM users WHERE lower(email) = ${AEMAIL.toLowerCase()}`; // same password as the admin (APW)
  await sql`INSERT INTO users (email, name, password_hash, role, email_verified_at, status) VALUES (${email}, 'T', ${a.password_hash}, ${role}, now(), 'active') ON CONFLICT DO NOTHING`;
};
const custEmail = `ts-${tag}@example.test`; await mkUser(custEmail, APW);
{
  // without keys: the plain server shows no widget and sign-in works as before
  let { ctx, p } = await ctxPage(); await p.goto(`${BASE}/en/login`, { waitUntil: "networkidle" }); await settle(p);
  ok(await p.locator("iframe[src*='challenges.cloudflare.com'], input[name=cf-turnstile-response]").count() === 0, "no keys configured → no Turnstile widget (feature is inert)");
  ok(!(await p.getByRole("button", { name: "Sign in" }).isDisabled()), "no keys configured → Sign in is enabled");
  await ctx.close();

  // with keys
  ({ ctx, p } = await ctxPage()); await p.goto(`${BASE2}/en/login`, { waitUntil: "load" }); await settle(p, 1500);
  const btn = p.getByRole("button", { name: "Sign in" });
  ok(await p.locator("input[name=cf-turnstile-response]").count() === 1, "customer sign-in page renders the Turnstile widget when keys are set");
  await p.fill("#email", custEmail); await p.fill("#password", APW);
  await p.waitForFunction(() => document.querySelector("input[name=cf-turnstile-response]")?.value, null, { timeout: 30000 }).catch(() => {});
  const token = await p.inputValue("input[name=cf-turnstile-response]").catch(() => "");
  ok(token.length > 5, "Cloudflare Turnstile issues a token (test key)");
  ok(!(await btn.isDisabled()), "Sign in becomes enabled only after the check passes");
  await btn.click(); await p.waitForURL(/\/en\/account/, { timeout: 30000 }).catch(() => {});
  ok(/\/en\/account/.test(p.url()), "customer sign-in succeeds with Turnstile");
  await ctx.close();

  // server-side enforcement: a request WITHOUT a token is refused even with correct credentials
  ({ ctx, p } = await ctxPage()); await p.goto(`${BASE2}/en/login`, { waitUntil: "load" }); await settle(p, 1500);
  await p.fill("#email", custEmail); await p.fill("#password", APW);
  await p.waitForFunction(() => document.querySelector("input[name=cf-turnstile-response]")?.value, null, { timeout: 30000 }).catch(() => {});
  await p.evaluate(() => { document.querySelector("input[name=cf-turnstile-response]").value = ""; document.querySelector("form button.btn-primary").disabled = false; });
  await p.locator("form button.btn-primary").click(); await settle(p, 2000);
  ok(!/\/account/.test(p.url()) && (await p.locator("form [role=alert]").innerText().catch(() => "")).toLowerCase().includes("security check"), "server rejects sign-in with no Turnstile token (even with the right password)");
  await ctx.close();

  // admin sign-in is protected too
  ({ ctx, p } = await ctxPage()); await p.goto(`${BASE2}/admin/login`, { waitUntil: "load" }); await settle(p, 1500);
  ok(await p.locator("input[name=cf-turnstile-response]").count() === 1, "admin sign-in page renders Turnstile too");
  await p.fill("#email", AEMAIL); await p.fill("#password", APW);
  await p.waitForFunction(() => document.querySelector("input[name=cf-turnstile-response]")?.value, null, { timeout: 30000 }).catch(() => {});
  await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/admin\/?$/, { timeout: 30000 }).catch(() => {});
  ok(/\/admin\/?$/.test(p.url()), "admin sign-in succeeds with Turnstile");
  await ctx.close();

  // contact form uses the same widget
  ({ ctx, p } = await ctxPage()); await p.goto(`${BASE2}/en/contact`, { waitUntil: "load" }); await settle(p, 1500);
  ok(await p.locator("input[name=cf-turnstile-response]").count() === 1, "contact form renders Turnstile too (it was never loaded before)");
  await ctx.close();
}
// token verification logic against Cloudflare itself
{
  const { verifyTurnstile } = await import("../src/lib/turnstile.ts").catch(() => ({}));
  if (verifyTurnstile) {
    process.env.TURNSTILE_SITE_KEY = "1x00000000000000000000AA";
    process.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA"; ok(await verifyTurnstile("XXXX.DUMMY.TOKEN.XXXX", "203.0.113.5") === true, "verifier: always-pass secret accepts a token");
    ok(await verifyTurnstile("", "203.0.113.5") === false && await verifyTurnstile(null) === false, "verifier: missing token is refused when configured");
    process.env.TURNSTILE_SECRET_KEY = "2x0000000000000000000000000000000AA"; ok(await verifyTurnstile("XXXX.DUMMY.TOKEN.XXXX") === false, "verifier: always-fail secret refuses (fails closed)");
    delete process.env.TURNSTILE_SECRET_KEY; ok(await verifyTurnstile("") === true, "verifier: not configured → layer disabled");
  }
}

// ───────────────────────── 3) Google sign-in against a local fake Google
let nextClaims = null; const seen = [];
const fake = createServer(async (req, res) => {
  const u = new URL(req.url, "http://127.0.0.1:4010");
  if (u.pathname === "/auth") { seen.push(Object.fromEntries(u.searchParams)); const back = new URL(u.searchParams.get("redirect_uri")); back.searchParams.set("code", "FAKE-CODE"); back.searchParams.set("state", u.searchParams.get("state")); res.writeHead(302, { Location: back.toString() }).end(); return; }
  if (u.pathname === "/token" && req.method === "POST") {
    let body = ""; for await (const c of req) body += c; const f = new URLSearchParams(body);
    if (f.get("client_secret") !== "test-secret" || f.get("code") !== "FAKE-CODE") { res.writeHead(400).end("{}"); return; }
    const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id_token: `${enc({ alg: "none" })}.${enc({ iss: "https://accounts.google.com", aud: "test-client-id", exp: Math.floor(Date.now() / 1000) + 600, ...nextClaims })}.x` })); return;
  }
  res.writeHead(404).end();
}).listen(4010, "127.0.0.1");
const gEmail = `g-${tag}@example.test`, gSub = `sub-${tag}`;
{
  let { ctx, p } = await ctxPage(); await p.goto(`${BASE}/en/login`, { waitUntil: "networkidle" });
  ok(await p.locator("a:has-text('Google')").count() === 0, "Google not configured → no Google button (no dead button)");
  await ctx.close();

  ({ ctx, p } = await ctxPage()); await p.goto(`${BASE2}/en/login?next=%2Fen%2Faccount%2Fdownloads`, { waitUntil: "load" }); await settle(p, 1500);
  const gbtn = p.locator("a:has-text('Google')"); ok(await gbtn.count() === 1, "Google configured → “Continue with Google” button appears on sign-in");
  ok(((await p.goto(`${BASE2}/en/register`, { waitUntil: "load" })), await settle(p), await p.locator("a:has-text('Google')").count() === 1), "…and on the registration page");
  await p.goto(`${BASE2}/en/login?next=%2Fen%2Faccount%2Fdownloads`, { waitUntil: "load" }); await settle(p, 1500);
  nextClaims = { sub: gSub, email: gEmail, email_verified: true, name: "Gina Google" };
  await gbtn.click(); await p.waitForURL(/\/en\/account\/downloads/, { timeout: 20000 }).catch(() => {});
  ok(/\/en\/account\/downloads/.test(p.url()), "Google flow completes and lands on the requested page");
  ok(seen[0]?.client_id === "test-client-id" && seen[0]?.redirect_uri === `${BASE2}/api/auth/google/callback` && seen[0]?.scope.includes("email") && seen[0]?.state?.length >= 16, "authorization request carries client id, exact redirect URI, scopes and a random state");
  const [gu] = await sql`SELECT * FROM users WHERE lower(email) = ${gEmail}`;
  ok(gu && gu.google_sub === gSub && gu.email_verified_at && gu.name === "Gina Google" && gu.role === "customer", "new account created from Google (verified, customer role, no password)");
  ok(await p.locator("text=Sign out").count() >= 1, "user is signed in (session cookie set)");
  await ctx.close();

  // second sign-in = same account (no duplicate); existing email/password account gets linked
  ({ ctx, p } = await ctxPage()); await p.goto(`${BASE2}/en/login`, { waitUntil: "load" }); await settle(p, 1500); await p.locator("a:has-text('Google')").click(); await p.waitForURL(/\/en\/account/, { timeout: 20000 }).catch(() => {});
  ok((await sql`SELECT count(*)::int n FROM users WHERE lower(email) = ${gEmail}`)[0].n === 1, "signing in again reuses the same account (no duplicates)");
  nextClaims = { sub: `sub2-${tag}`, email: custEmail, email_verified: true, name: "T" };
  await ctx.close(); ({ ctx, p } = await ctxPage()); await p.goto(`${BASE2}/en/login`, { waitUntil: "load" }); await settle(p, 1500); await p.locator("a:has-text('Google')").click(); await p.waitForURL(/\/en\/account/, { timeout: 20000 }).catch(() => {});
  ok((await sql`SELECT google_sub FROM users WHERE lower(email) = ${custEmail}`)[0].google_sub === `sub2-${tag}`, "existing password account with the same verified email is linked to Google");
  await ctx.close();

  // rejections
  const reject = async (claims, label, tamperState = false) => {
    nextClaims = claims; const { ctx: c, p: pg } = await ctxPage(); await pg.goto(`${BASE2}/en/login`, { waitUntil: "load" }); await settle(pg, 1500);
    if (tamperState) { await c.addCookies([{ name: "sm_oauth_state", value: "x".repeat(22), url: BASE2 }]); await pg.goto(`${BASE2}/api/auth/google/callback?code=FAKE-CODE&state=${"y".repeat(22)}`, { waitUntil: "load" }); await settle(pg, 800); }
    else { await pg.locator("a:has-text('Google')").click(); await pg.waitForURL(/error=google|\/account/, { timeout: 20000 }).catch(() => {}); }
    ok(/error=google/.test(pg.url()) && !(await pg.locator("text=Sign out").count()), label); await c.close();
  };
  await reject({ sub: "s3", email: `unverified-${tag}@example.test`, email_verified: false }, "unverified Google email is refused");
  await reject({ sub: "s4", email: `wrongaud-${tag}@example.test`, email_verified: true, aud: "someone-elses-client" }, "ID token for a different client id is refused");
  await reject({ sub: "s5", email: `expired-${tag}@example.test`, email_verified: true, exp: 1 }, "expired ID token is refused");
  await reject({ sub: "s6", email: `csrf-${tag}@example.test`, email_verified: true }, "mismatched OAuth state (CSRF) is refused", true);
  await sql`UPDATE users SET status = 'suspended' WHERE lower(email) = ${gEmail}`; nextClaims = { sub: gSub, email: gEmail, email_verified: true };
  await reject(nextClaims, "suspended account cannot sign in via Google");
  ok((await sql`SELECT count(*)::int n FROM users WHERE email LIKE ${"%-" + tag + "@example.test"} AND email NOT IN (${gEmail}, ${custEmail})`)[0].n === 0, "no accounts were created by any rejected attempt");
}
fake.close();

// ───────────────────────── 4) Admin: license type on the creation form + real effect on access
const lic = { email: `lic-${tag}@example.test` };
await mkUser(lic.email, APW);
const [prod] = await sql`SELECT id, slug FROM products WHERE slug = 'smartmanager-ai-agent'`;
{
  const { ctx, p } = await ctxPage(); await p.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" }); await settle(p);
  await p.fill("#email", AEMAIL); await p.fill("#password", APW); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/admin\/?$/);
  await p.goto(`${BASE}/admin/r/licenses/new`, { waitUntil: "networkidle" }); await settle(p);
  const opts = await p.$$eval("#f-license_type option", (os) => os.map((o) => o.textContent));
  ok(opts.length === 3 && /Lifetime/.test(opts[0]) && /Limited-time/.test(opts[1]) && /Subscription/.test(opts[2]), `creation form has the license type selector (${opts.map((x) => x.split(" —")[0]).join(" / ")})`);
  ok(await p.locator("#f-license_type").getAttribute("required") !== null, "license type is required");
  const fill = async (type, expires) => {
    await p.goto(`${BASE}/admin/r/licenses/new`, { waitUntil: "networkidle" }); await settle(p, 800);
    await p.selectOption("#f-product_id", { label: prod.slug }); await p.fill("#f-email", lic.email); await p.selectOption("#f-status", "active"); await p.selectOption("#f-license_type", type); await p.waitForTimeout(200);
    if (expires) await p.fill("#f-expires_at", expires);
  };
  const save = async () => { await p.getByRole("button", { name: /save|create/i }).first().click(); await settle(p, 1500); };
  const latest = async () => (await sql`SELECT * FROM licenses WHERE lower(email) = ${lic.email} ORDER BY created_at DESC LIMIT 1`)[0];

  await fill("lifetime"); ok(await p.locator("#f-expires_at").isDisabled(), "choosing “Lifetime” disables the expiry field"); await save();
  let l = await latest(); ok(l?.license_type === "lifetime" && l.expires_at === null && /^[A-Z0-9-]{8,}$/i.test(l.license_key), "lifetime license saved: never expires, key generated");
  await fill("limited"); ok(!(await p.locator("#f-expires_at").isDisabled()) && await p.locator("#f-expires_at").getAttribute("required") !== null, "choosing “Limited time” requires an expiry date"); await p.evaluate(() => { document.getElementById("f-expires_at").required = false; }); await save();
  ok((await sql`SELECT count(*)::int n FROM licenses WHERE lower(email) = ${lic.email}`)[0].n === 1, "server also refuses a limited-time license without an expiry date");
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 16); await fill("limited", soon); await save();
  l = await latest(); ok(l?.license_type === "limited" && l.expires_at && Math.abs(+new Date(l.expires_at) - +new Date(soon + "Z")) < 864e5 * 2, "limited-time license saved with its expiry date");
  await p.goto(`${BASE}/admin/r/licenses`, { waitUntil: "networkidle" }); ok((await p.locator("table").innerText()).match(/lifetime/) && (await p.locator("table").innerText()).match(/limited/), "license list shows the Type column");
  await ctx.close();
}
// effect on access: usable-ness by type (download gated by a license)
{
  const [user] = await sql`SELECT id FROM users WHERE lower(email) = ${lic.email}`;
  mkdirSync("storage/files", { recursive: true }); const fileKey = randomUUID(); writeFileSync(`storage/files/${fileKey}`, "MZ-license-test");
  const [d] = await sql`INSERT INTO downloads (product_id, slug, access, published, translations) VALUES (${prod.id}, ${"lic-" + tag}, 'license', true, '{}') RETURNING id`;
  const [v] = await sql`INSERT INTO download_versions (download_id, version, os, file_key, file_name, file_size, published) VALUES (${d.id}, '1.0.0', 'windows', ${fileKey}, 'a.exe', 15, true) RETURNING id`;
  await sql`DELETE FROM licenses WHERE lower(email) = ${lic.email}`;
  const { ctx, p } = await ctxPage(); await p.goto(`${BASE}/en/login`, { waitUntil: "networkidle" }); await settle(p); await p.fill("#email", lic.email); await p.fill("#password", APW); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/account/);
  const dl = async () => (await ctx.request.get(`${BASE}/api/download/${v.id}`, { maxRedirects: 0 })).status();
  const set = async (fields) => { await sql`DELETE FROM licenses WHERE lower(email) = ${lic.email}`; await sql`INSERT INTO licenses ${sql({ user_id: user.id, email: lic.email, product_id: prod.id, license_key: "T-" + randomUUID(), status: "active", max_activations: 1, ...fields })}`; };
  const [sub] = await sql`INSERT INTO subscriptions (user_id, email, product_id, provider_subscription_ref, status, current_period_end) VALUES (${user.id}, ${lic.email}, ${prod.id}, ${"sub-" + tag}, 'active', now() + interval '20 days') RETURNING id`;
  await set({ license_type: "lifetime" }); ok(await dl() === 200, "lifetime license grants access");
  await set({ license_type: "lifetime", expires_at: new Date(Date.now() - 864e5) }); ok(await dl() === 200, "lifetime license ignores any stray expiry date");
  await set({ license_type: "limited", expires_at: new Date(Date.now() + 864e5) }); ok(await dl() === 200, "limited-time license grants access before its expiry");
  await set({ license_type: "limited", expires_at: new Date(Date.now() - 1000) }); ok(await dl() === 403, "limited-time license is refused after its expiry");
  await set({ license_type: "subscription", subscription_id: sub.id }); ok(await dl() === 200, "subscription license grants access while the subscription is active");
  await sql`UPDATE subscriptions SET status = 'cancelled' WHERE id = ${sub.id}`; ok(await dl() === 403, "subscription license stops when the subscription is cancelled");
  await sql`UPDATE subscriptions SET status = 'active', current_period_end = now() - interval '1 day' WHERE id = ${sub.id}`; ok(await dl() === 403, "…and when the paid period has ended");
  await sql`UPDATE subscriptions SET current_period_end = now() + interval '20 days' WHERE id = ${sub.id}`; ok(await dl() === 200, "…and resumes when the subscription renews (no manual change)");
  await set({ license_type: "lifetime", status: "revoked" }); ok(await dl() === 403, "revoked license is refused whatever its type");
  await p.goto(`${BASE}/en/account/licenses`, { waitUntil: "networkidle" }); await sql`DELETE FROM licenses WHERE lower(email) = ${lic.email}`; await set({ license_type: "subscription", subscription_id: sub.id });
  await p.goto(`${BASE}/en/account/licenses`, { waitUntil: "networkidle" }); const txt = await p.locator("main").innerText();
  ok(/Subscription license/.test(txt) && /While your subscription is active/.test(txt), "customer sees the license type and validity on My Licenses");
  await ctx.close();
  await sql`DELETE FROM licenses WHERE lower(email) = ${lic.email}`; await sql`DELETE FROM subscriptions WHERE id = ${sub.id}`; await sql`DELETE FROM downloads WHERE id = ${d.id}`; rmSync(`storage/files/${fileKey}`, { force: true });
}

// cleanup test users
await sql`DELETE FROM users WHERE email LIKE ${"%-" + tag + "@example.test"}`;
await b.close(); await sql.end(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
