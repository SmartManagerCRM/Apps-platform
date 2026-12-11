// Browser-only smoke test for a deployed environment (no DB/file access needed).
// Run: BASE=https://staging.smartmanager.me ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/smoke-remote.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE, AE = process.env.ADMIN_EMAIL, AP = process.env.ADMIN_PASSWORD;
if (!BASE) throw new Error("BASE required");
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext(); const page = await ctx.newPage();
page.on("pageerror", (e) => errs.push(e.message)); page.on("response", (r) => { if (r.status() >= 400 && /_next\/static/.test(r.url())) errs.push(`${r.status()} ${r.url()}`); });

// catalog + hydration-dependent interactions
await page.goto(`${BASE}/en/products`, { waitUntil: "networkidle" });
const before = await page.locator("article, [data-product]").count();
await page.fill("input[type=search]", "agent"); await page.waitForTimeout(500);
const after = await page.locator("article, [data-product]").count();
ok(after >= 1 && after < before, `catalog search narrows results client-side (${before} → ${after})`);
// language switcher + RTL
await page.goto(`${BASE}/en`, { waitUntil: "networkidle" });
await page.click("button[aria-haspopup]:has-text('EN')").catch(() => {});
await page.goto(`${BASE}/ar`, { waitUntil: "networkidle" }); ok(await page.locator("html[dir=rtl]").count() === 1, "Arabic page is RTL");
// mobile menu hydrates
const m = await b.newContext({ viewport: { width: 390, height: 800 } }); const mp = await m.newPage();
await mp.goto(`${BASE}/en`, { waitUntil: "networkidle" }); await mp.click("button[aria-label='Menu'], button:has-text('Menu')"); await mp.waitForTimeout(300);
ok(await mp.locator("nav a:visible, [role=dialog] a:visible").count() > 3, "mobile menu opens (client JS works)");
// contact form → stored/accepted
await page.goto(`${BASE}/en/contact`, { waitUntil: "networkidle" });
await page.fill("#c-name", "Staging Smoke"); await page.fill("#c-email", "smoke@example.test"); await page.fill("#c-subject", "Smoke test"); await page.fill("#c-message", "Automated staging smoke test message, please ignore.");
await page.waitForTimeout(3000); await page.click("button[type=submit]"); await page.waitForSelector("[role=status]", { timeout: 20000 }).catch(() => {});
ok(await page.locator("[role=status]").count() === 1, "contact form accepted on staging");
// checkout never grants without a configured provider
const r = await ctx.request.post(`${BASE}/api/checkout/00000000-0000-0000-0000-000000000000`, { form: { locale: "en" }, maxRedirects: 0 });
ok([303, 404].includes(r.status()), `checkout for unknown plan is harmless (${r.status()})`);
const w = await fetch(`${BASE}/api/webhooks/hosted-link`, { method: "POST", body: "{}" }); ok(w.status === 404, "webhook for disabled provider → 404");
const d = await fetch(`${BASE}/api/download/00000000-0000-0000-0000-000000000000`); ok(d.status === 404, "unknown download → 404");

// admin
if (AE && AP) {
  const a = await (await b.newContext()).newPage(); a.on("pageerror", (e) => errs.push(e.message));
  await a.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" }); await a.fill("#email", AE); await a.fill("#password", "definitely-wrong");
  await a.click("button:has-text('Sign in')"); await a.waitForSelector("form [role=alert]"); ok(true, "wrong admin password rejected");
  await a.waitForTimeout(900); await a.fill("#password", AP); await a.click("button:has-text('Sign in')"); await a.waitForURL(/\/admin\/?$/, { timeout: 20000 });
  ok(true, "super admin signs in");
  for (const p of ["", "/r/products", "/users", "/payments", "/audit", "/settings", "/messages", "/translations"]) { const x = await a.context().request.get(`${BASE}/admin${p}`); ok(x.status() === 200, `admin ${p || "/"} opens`); }
  const msgs = await a.context().request.get(`${BASE}/admin/messages`); ok((await msgs.text()).includes("Staging Smoke"), "contact message visible in admin Messages");
  const anon = await fetch(`${BASE}/admin/users`, { redirect: "manual" }); ok(anon.status >= 300 && anon.status < 400, "anonymous /admin/users redirects");
}
ok(errs.length === 0, `no page errors / failed static assets (${errs.slice(0, 3).join(" | ") || "none"})`);
await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
