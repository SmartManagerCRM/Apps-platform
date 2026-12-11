// Admin auth, RBAC, upload validation. Run: BASE=http://localhost:3100 node tests/admin.mjs  (needs bootstrap admin from .env)
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
const AEMAIL = process.env.ADMIN_EMAIL ?? process.env.BOOTSTRAP_ADMIN_EMAIL, APW = process.env.ADMIN_PASSWORD ?? process.env.BOOTSTRAP_ADMIN_PASSWORD;
const sql = postgres(process.env.DATABASE_URL, { max: 2 });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const tag = Date.now(); const b = await chromium.launch();
const login = async (email, pw) => { const ctx = await b.newContext(); const p = await ctx.newPage(); await p.goto(`${BASE}/admin/login`); await p.fill("#email", email); await p.fill("#password", pw); await p.click("button:has-text('Sign in')"); await p.waitForTimeout(2500); return { ctx, p }; };
const status = async ({ ctx }, path) => { const r = await ctx.request.get(`${BASE}${path}`, { maxRedirects: 0 }); return { s: r.status(), loc: r.headers()["location"] ?? "" }; };
const [adm] = await sql`SELECT password_hash FROM users WHERE lower(email) = ${AEMAIL.toLowerCase()}`;
const mk = async (role) => { const e = `${role}-${tag}@example.test`; await sql`INSERT INTO users (email, name, password_hash, role, email_verified_at, status) VALUES (${e}, ${role}, ${adm.password_hash}, ${role}, now(), 'active')`; return e; };
const cm = await mk("content_manager"), sm = await mk("support_manager");
const [prod] = await sql`SELECT id FROM products LIMIT 1`;
const [d] = await sql`INSERT INTO downloads (product_id, slug, access, published, translations) VALUES (${prod.id}, ${"e2e-up-" + tag}, 'purchase', false, '{}') RETURNING id`;
const [v] = await sql`INSERT INTO download_versions (download_id, version, os) VALUES (${d.id}, '0.0.1', 'windows') RETURNING id`;
try {
  // anonymous
  const anon = { ctx: await b.newContext() };
  let r = await status(anon, "/admin"); ok(r.s >= 300 && r.s < 400 && /admin\/login/.test(r.loc), "anonymous /admin → login redirect");
  r = await anon.ctx.request.put(`${BASE}/api/admin/upload?version=${v.id}&name=a.exe`, { data: "MZ" }); ok(r.status() === 403, "anonymous upload → 403");
  const bad = await login(AEMAIL, "wrong-password"); ok(/admin\/login/.test(bad.p.url()), "wrong admin password stays on login");
  // regular customer cannot enter admin
  const custEmail = `cust-${tag}@example.test`; await sql`INSERT INTO users (email, name, password_hash, role, email_verified_at, status) VALUES (${custEmail}, 'c', ${adm.password_hash}, 'customer', now(), 'active')`;
  const cust = await login(custEmail, APW); r = await status(cust, "/admin/users"); ok(r.s >= 300 && /admin\/login/.test(r.loc), "customer role cannot open /admin/users");
  r = await cust.ctx.request.put(`${BASE}/api/admin/upload?version=${v.id}&name=a.exe`, { data: "MZ" }); ok(r.status() === 403, "customer upload → 403");
  // super admin
  const sa = await login(AEMAIL, APW); ok(/\/admin\/?$/.test(sa.p.url()), "super admin signs in to /admin");
  for (const m of ["", "/users", "/payments", "/audit", "/settings", "/customers", "/messages", "/translations", "/r/products"]) { const x = await sa.ctx.request.get(`${BASE}/admin${m}`); ok(x.status() === 200, `super admin can open /admin${m}`); }
  // content manager
  const c = await login(cm, APW);
  for (const m of ["/r/products", "/translations", "/seo"]) { const x = await c.ctx.request.get(`${BASE}/admin${m}`); ok(x.status() === 200, `content_manager allowed: /admin${m}`); }
  for (const m of ["/users", "/payments", "/audit", "/customers", "/settings"]) { const x = await status(c, `/admin${m}`); ok(x.s >= 300 && x.s < 400 && /admin\?denied=1/.test(x.loc), `content_manager denied: /admin${m}`); }
  // support manager
  const s = await login(sm, APW);
  for (const m of ["/customers", "/messages", "/purchases"]) { const x = await s.ctx.request.get(`${BASE}/admin${m}`); ok(x.status() === 200, `support_manager allowed: /admin${m}`); }
  for (const m of ["/r/products", "/users", "/payments", "/translations"]) { const x = await status(s, `/admin${m}`); ok(x.s >= 300 && x.s < 400 && /admin\?denied=1/.test(x.loc), `support_manager denied: /admin${m}`); }
  // upload validation (super admin)
  const up = (name, data, ver = v.id, hdr = {}) => sa.ctx.request.put(`${BASE}/api/admin/upload?version=${ver}&name=${name}`, { data, headers: hdr });
  r = await up("evil.apk", Buffer.from("PK\x03\x04x")); ok(r.status() === 400, ".apk rejected (store-only policy)");
  r = await up("run.sh", Buffer.from("#!/bin/sh")); ok(r.status() === 400, ".sh rejected");
  r = await up("fake.exe", Buffer.from("<html>not an exe</html>")); ok(r.status() === 400 && (await r.json()).error === "file_content_mismatch", "fake .exe (wrong magic bytes) rejected");
  r = await up("empty.zip", Buffer.alloc(0)); ok(r.status() === 400, "empty file rejected");
  r = await up("x.exe", Buffer.from("MZ"), v.id, { origin: "https://evil.example" }); ok(r.status() === 403, "cross-origin upload rejected");
  r = await up("setup.exe", Buffer.concat([Buffer.from("MZ"), Buffer.alloc(1000, 7)]), v.id); const j = await r.json();
  ok(r.status() === 200 && j.size === 1002 && /^[0-9a-f]{64}$/.test(j.sha256), "valid .exe accepted with size + sha256");
  const [row] = await sql`SELECT file_key, file_name, sha256 FROM download_versions WHERE id = ${v.id}`;
  ok(/^[0-9a-f-]{36}$/.test(row.file_key) && row.file_name === "setup.exe" && row.sha256 === j.sha256, "stored under opaque UUID key (not the user's file name)");
  ok((await sql`SELECT 1 FROM audit_log WHERE action = 'download.upload' AND entity_id = ${v.id}`).length === 1, "upload audit-logged");
  r = await up("a.exe", Buffer.from("MZ"), randomUUID()); ok(r.status() === 404, "upload to unknown version → 404");
} finally {
  const key = (await sql`SELECT file_key FROM download_versions WHERE id = ${v.id}`)[0]?.file_key;
  await sql`DELETE FROM downloads WHERE id = ${d.id}`; await sql`DELETE FROM users WHERE lower(email) IN (${cm}, ${sm}, ${`cust-${tag}@example.test`})`;
  if (key) (await import("node:fs")).rmSync(`storage/files/${key}`, { force: true });
  await b.close(); await sql.end();
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
