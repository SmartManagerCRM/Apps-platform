// Creating / editing / revoking a license in the admin also unlocks the INSTALLABLE app in the apps activation service (mocked here).
// Run: BASE_ON=http://localhost:3102 (server started with ACTIVATION_API_URL=http://localhost:4599 ACTIVATION_ADMIN_TOKEN=<mock token>)
//      BASE_OFF=http://localhost:3100 (server without the token)   node tests/license-app-activation.mjs   (needs DATABASE_URL + BOOTSTRAP_ADMIN_* from .env)
import { createRequire } from "node:module";
import { createServer } from "node:http";
import postgres from "postgres";
const { chromium } = createRequire(import.meta.url)("playwright");
const ON = process.env.BASE_ON ?? "http://localhost:3102", OFF = process.env.BASE_OFF ?? "http://localhost:3100", TOKEN = process.env.MOCK_TOKEN ?? "mock-admin-token-0123456789";
const sql = postgres(process.env.DATABASE_URL, { max: 2 });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const calls = []; let failNext = false, n = 0;
const mock = createServer((req, res) => { let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
  const body = b ? JSON.parse(b) : {}; calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, body });
  if (failNext) { failNext = false; res.writeHead(500, { "content-type": "application/json" }); return res.end(JSON.stringify({ error: "boom" })); }
  res.writeHead(200, { "content-type": "application/json" });
  if (req.method === "GET" && req.url === "/admin/api/products") return res.end(JSON.stringify({ products: [{ id: "smartmanager.loyalty", name: "Loyalty", active: true }, { id: "smartmanager.installments", name: "Installments", active: true }] }));
  if (req.url === "/admin/api/grant") return res.end(JSON.stringify({ ok: true, entitlementId: `ent_mock${++n}`, customerId: "cus_x" }));
  res.end(JSON.stringify({ ok: true, status: "revoked" })); }); }).listen(4599);
const tag = Date.now().toString().slice(-7), email = `App-Act-${tag}@Example.com`;
const b = await chromium.launch(); const errs = [];
const mk = async (base) => { const pg = await (await b.newContext({ viewport: { width: 1366, height: 1000 } })).newPage(); pg.on("pageerror", (e) => errs.push(e.message.slice(0, 80))); pg.on("dialog", (d) => d.accept());
  await pg.goto(base + "/admin/login"); await pg.fill("#email", process.env.BOOTSTRAP_ADMIN_EMAIL); await pg.fill("#password", process.env.BOOTSTRAP_ADMIN_PASSWORD); await pg.getByRole("button", { name: "Sign in" }).click(); await pg.waitForURL(/\/admin\/?$/, { timeout: 30000 }); return pg; };
const [loy] = await sql`SELECT id FROM products WHERE slug = 'smartmanager-loyalty'`, [clinic] = await sql`SELECT id FROM products WHERE slug = 'smartmanager-clinic'`;
const lic = (id) => sql`SELECT * FROM licenses WHERE id = ${id}`.then((r) => r[0]);
const save = async (pg) => { await pg.locator("form button.btn-primary", { hasText: "Save" }).click(); await pg.waitForTimeout(3000); return (await pg.locator("main [role=status]").first().innerText().catch(() => "")).trim(); };
const create = async (pg, prod, type = "lifetime", expires) => { await pg.goto(pg.url().split("/admin")[0] + "/admin/r/licenses/new"); await pg.selectOption("#f-product_id", prod); await pg.fill("#f-email", email); await pg.selectOption("#f-license_type", type); if (expires) await pg.fill("#f-expires_at", expires); const note = await save(pg); return { note, id: (pg.url().match(/licenses\/([0-9a-f-]{36})/) || [])[1] }; };
try {
  const on = await mk(ON), off = await mk(OFF);
  ok((await sql`SELECT activation_product_id FROM products WHERE id = ${loy.id}`)[0].activation_product_id === "smartmanager.loyalty", "Loyalty is mapped to the activation product smartmanager.loyalty");

  // 1) lifetime → grant
  let r = await create(on, loy.id); let l = await lic(r.id);
  const g = calls.filter((c) => c.url === "/admin/api/grant");
  ok(g.length === 1 && g[0].method === "POST" && g[0].auth === `Bearer ${TOKEN}`, "license created → ONE grant call, authenticated with the admin token");
  ok(g[0].body.email === email.toLowerCase() && g[0].body.productId === "smartmanager.loyalty" && g[0].body.mode === "lifetime", `grant: lowercase email, product id, mode lifetime (${JSON.stringify(g[0].body).slice(0, 110)}…)`);
  ok(l.activation_sync === "synced" && l.activation_entitlement_id === "ent_mock1", "license remembers the activation entitlement id and is marked synced");
  ok(/installable app is unlocked/.test(r.note), "admin sees “installable app is unlocked”");
  await on.goto(ON + "/admin/r/licenses"); ok((await on.locator("table").innerText()).includes("synced"), "licenses list shows the App activation status");

  // 2) edit to limited-time → old grant revoked, new one with an end date
  calls.length = 0; const exp = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 16);
  await on.goto(`${ON}/admin/r/licenses/${r.id}`); await on.selectOption("#f-license_type", "limited"); await on.fill("#f-expires_at", exp); await save(on);
  ok(calls[0]?.url === "/admin/api/entitlements/ent_mock1/revoke" && calls[1]?.url === "/admin/api/grant" && calls[1].body.mode === "until" && Math.abs(+new Date(calls[1].body.until) - +new Date(exp + "Z")) < 36 * 3600e3, "edit to limited-time → previous grant revoked, new grant with mode 'until' and the expiry date");
  l = await lic(r.id); ok(l.activation_entitlement_id === "ent_mock2", "new entitlement id stored (no stale id)");

  // 3) revoke → revoke call
  calls.length = 0; await on.goto(`${ON}/admin/r/licenses/${r.id}`); await on.getByRole("button", { name: "Revoke" }).click(); await on.waitForTimeout(3000);
  l = await lic(r.id); ok(calls.length === 1 && calls[0].url === "/admin/api/entitlements/ent_mock2/revoke" && l.activation_sync === "revoked" && l.activation_entitlement_id === null, "revoking the license revokes the app entitlement");

  // 4) activation service failure → license still saved, clear message, retry works
  failNext = true; calls.length = 0; r = await create(on, loy.id); l = await lic(r.id);
  ok(!!r.id && /could NOT be unlocked/.test(r.note) && /^failed/.test(l.activation_sync), "service error → license saved, admin told the app could NOT be unlocked");
  calls.length = 0; await on.goto(`${ON}/admin/r/licenses/${r.id}`); const note = await save(on); l = await lic(r.id);
  ok(l.activation_sync === "synced" && /is unlocked/.test(note), "saving again retries and succeeds");

  // 5) product without an activation id → no calls
  calls.length = 0; r = await create(on, clinic.id); l = await lic(r.id); ok(calls.length === 0 && l.activation_sync === null && !/installable app/.test(r.note), "product without an activation id → nothing sent, no app message");

  // 5b) installable product (download) WITHOUT an activation id → the admin is told, nothing is sent
  const [inst] = await sql`SELECT id, cta_mode, activation_product_id FROM products WHERE slug = 'smartmanager-installments'`;
  await sql`UPDATE products SET cta_mode = 'download', activation_product_id = NULL WHERE id = ${inst.id}`;
  try { calls.length = 0; r = await create(on, inst.id); ok(calls.length === 0 && /no App activation product ID/.test(r.note), "installable product without an activation id → license saved, admin told the app is NOT unlocked and why"); }
  finally { await sql`UPDATE products SET cta_mode = ${inst.cta_mode}, activation_product_id = ${inst.activation_product_id} WHERE id = ${inst.id}`; }

  // 5c) a NEW installable app: connected automatically (default ID smartmanager.<slug>), and the ID is checked against the service
  const newProduct = async (slug, idField) => {
    await on.goto(ON + "/admin/r/products/new");
    await on.fill("#f-slug", slug); await on.selectOption("#f-product_type", "mobile"); await on.selectOption("#f-status", "available"); await on.selectOption("#f-cta_mode", "download"); await on.selectOption("#f-icon_key", "cube");
    await on.fill("#tr-en-name", "ZZ App " + slug); await on.fill("#tr-en-tagline", "t"); await on.fill("#tr-en-short", "Temporary installable app."); await on.selectOption("#f-pricing_model", "lifetime");
    if (idField) await on.fill("#f-activation_product_id", idField);
    const note = await save(on); return { note, id: (on.url().match(/products\/([0-9a-f-]{36})/) || [])[1] };
  };
  const a1 = await newProduct(`zz-newapp-${tag}`); const [p1] = await sql`SELECT activation_product_id FROM products WHERE id = ${a1.id}`;
  ok(p1.activation_product_id === `smartmanager.zz-newapp-${tag}` && /set automatically/.test(a1.note) && /NOT found in the activation service/.test(a1.note), "new installable app: ID derived automatically (smartmanager.<slug>) and the admin is warned it is not registered in the service yet");
  const a2 = await newProduct(`zz-known-${tag}`, "smartmanager.loyalty"); ok(/connected to the apps activation service as "smartmanager.loyalty"/.test(a2.note) && !/NOT found/.test(a2.note), "an ID that exists in the activation service is confirmed as connected");
  await sql`DELETE FROM products WHERE slug LIKE ${"zz-%-" + tag}`;

  // 6) server without the write token → saved, told plainly
  calls.length = 0; r = await create(off, loy.id); l = await lic(r.id);
  ok(!!r.id && calls.length === 0 && l.activation_sync === "not_configured" && /ACTIVATION_ADMIN_TOKEN/.test(r.note), "no write token configured → license saved, admin told the app was NOT unlocked and why");
  ok(errs.length === 0, `no page errors ${errs.join(" | ")}`);
} finally {
  await sql`DELETE FROM licenses WHERE lower(email) = ${email.toLowerCase()}`; await sql`DELETE FROM entitlements WHERE lower(email) = ${email.toLowerCase()}`; mock.close();
}
await b.close(); await sql.end(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
