// Admin creates a license for a customer → the app is activated for them (entitlement), shows in My Products, and follows edit/revoke.
// Run: BASE=http://localhost:3100 node tests/license-activation.mjs   (needs DATABASE_URL + BOOTSTRAP_ADMIN_* from .env). Cleans up after itself.
import { createRequire } from "node:module";
import postgres from "postgres";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100"; const sql = postgres(process.env.DATABASE_URL, { max: 2 });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const tag = Date.now().toString().slice(-7), email = `lic-act-${tag}@example.com`, email2 = `lic-unv-${tag}@example.com`, pw = "Pa55word!" + tag;
const b = await chromium.launch(); const errs = [];
const admin = await (await b.newContext({ viewport: { width: 1366, height: 1000 } })).newPage(); admin.on("pageerror", (e) => errs.push(e.message.slice(0, 80))); admin.on("dialog", (d) => d.accept());
const go = async (pg, path) => { await pg.goto(BASE + path, { waitUntil: "load" }); await pg.waitForTimeout(600); };
const register = async (em, verified) => { const c = await b.newContext(); const pg = await c.newPage(); await pg.goto(`${BASE}/en/register`); await pg.fill("#name", "Lic Test"); await pg.fill("#email", em); await pg.fill("#password", pw); await pg.click("button:has-text('Create account')"); await pg.waitForURL(/\/en\/account/); if (verified) await sql`UPDATE users SET email_verified_at = now() WHERE lower(email) = ${em}`; return pg; };
const owned = async (pg) => { await go(pg, "/en/account/products"); return (await pg.locator("main").innerText()); };
const ents = (em) => sql`SELECT e.*, p.slug FROM entitlements e JOIN products p ON p.id = e.product_id WHERE lower(e.email) = ${em} ORDER BY e.created_at`;
const [prod] = await sql`SELECT id, slug, translations->'en'->>'name' AS name FROM products WHERE slug = 'smartmanager-loyalty'`;
const create = async (em, type, extra = {}) => {
  await go(admin, "/admin/r/licenses/new"); await admin.selectOption("#f-product_id", prod.id); await admin.fill("#f-email", em); await admin.selectOption("#f-license_type", type);
  await admin.selectOption("#f-status", extra.status ?? "active"); if (extra.expires) await admin.fill("#f-expires_at", extra.expires);
  await admin.locator("form button.btn-primary", { hasText: "Save" }).click(); await admin.waitForTimeout(2500);
  return { url: admin.url(), note: (await admin.locator("main [role=status]").first().innerText().catch(() => "")).trim(), id: (admin.url().match(/licenses\/([0-9a-f-]{36})/) || [])[1] };
};
try {
  await go(admin, "/admin/login"); await admin.fill("#email", process.env.BOOTSTRAP_ADMIN_EMAIL); await admin.fill("#password", process.env.BOOTSTRAP_ADMIN_PASSWORD); await admin.getByRole("button", { name: "Sign in" }).click(); await admin.waitForURL(/\/admin\/?$/, { timeout: 30000 });
  const user = await register(email, true); const unv = await register(email2, false);
  ok(!(await owned(user)).includes(prod.name), "before: the customer does not own the app");

  // 1) lifetime license created by the admin → activated at once
  let r = await create(email, "lifetime"); ok(!!r.id && /activated/.test(r.note) && /My Products/.test(r.note), `lifetime license saved; admin sees the activation message (“${r.note.slice(0, 60)}…”)`);
  let [e] = await ents(email); let [l] = await sql`SELECT * FROM licenses WHERE id = ${r.id}`;
  ok(e && e.status === "active" && e.valid_until === null && e.slug === prod.slug && e.order_id === null, "an ACTIVE entitlement with no expiry exists for that email + product");
  ok(l.entitlement_id === e.id, "the license is linked to the entitlement"); ok(l.user_id && e.user_id === l.user_id, "linked to the customer's account (verified email)");
  ok((await owned(user)).includes(prod.name), "the app now shows in the customer's My Products");

  // 2) revoke from the edit form → the app is withdrawn
  await go(admin, `/admin/r/licenses/${r.id}`); await admin.getByRole("button", { name: "Revoke" }).click(); await admin.waitForTimeout(2500);
  [e] = await ents(email); ok(e.status === "revoked", "revoking the license revokes the entitlement"); ok(!(await owned(user)).includes(prod.name), "the app disappears from My Products");

  // 3) re-activate by editing the license status back to active
  await go(admin, `/admin/r/licenses/${r.id}`); await admin.selectOption("#f-status", "active"); await admin.locator("form button.btn-primary", { hasText: "Save" }).click(); await admin.waitForTimeout(2500);
  [e] = await ents(email); ok(e.status === "active" && (await ents(email)).length === 1, "setting the license back to active re-activates the SAME entitlement (no duplicates)"); ok((await owned(user)).includes(prod.name), "the app is back in My Products");

  // 4) limited-time license → entitlement ends with the license
  const exp = new Date(Date.now() + 30 * 864e5); const expStr = exp.toISOString().slice(0, 16);
  const email3 = `lic-lim-${tag}@example.com`; r = await create(email3, "limited", { expires: expStr }); [e] = await ents(email3);
  ok(e && e.status === "active" && e.valid_until && Math.abs(+new Date(e.valid_until) - +new Date(expStr + "Z")) < 36 * 3600e3, "limited-time license: entitlement valid until the license expiry date");
  ok(!e.user_id, "no account with that email yet → matched by email (not linked)");

  // 5) unverified account with the same email must NOT get it
  r = await create(email2, "lifetime"); [e] = await ents(email2); [l] = await sql`SELECT * FROM licenses WHERE id = ${r.id}`;
  ok(e && e.status === "active" && e.user_id === null && l.user_id === null, "unverified account: entitlement exists but is NOT linked to it");
  ok(!(await owned(unv)).includes(prod.name), "…and the unverified account does not see the app");
  await sql`UPDATE users SET email_verified_at = now() WHERE lower(email) = ${email2}`; ok((await owned(unv)).includes(prod.name), "once the customer verifies that email, the app appears");

  // 6) changing the license's email moves the activation
  await go(admin, `/admin/r/licenses/${r.id}`); await admin.fill("#f-email", `moved-${tag}@example.com`); await admin.locator("form button.btn-primary", { hasText: "Save" }).click(); await admin.waitForTimeout(2500);
  ok((await ents(`moved-${tag}@example.com`)).length === 1 && (await ents(email2)).length === 0, "editing the license email moves the entitlement to the new email");
  ok(errs.length === 0, `no page errors ${errs.join(" | ")}`);
} finally {
  await sql`DELETE FROM licenses WHERE lower(email) LIKE ${'%' + tag + '@example.com'}`; await sql`DELETE FROM entitlements WHERE lower(email) LIKE ${'%' + tag + '@example.com'}`; await sql`DELETE FROM users WHERE lower(email) LIKE ${'%' + tag + '@example.com'}`;
  ok((await sql`SELECT 1 FROM licenses WHERE lower(email) LIKE ${'%' + tag + '@example.com'}`).length === 0, "cleanup");
}
await b.close(); await sql.end(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
