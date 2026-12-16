// Admin screenshot upload → public product page, using only the website + admin UI (local, staging or production).
// Run: BASE=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/screenshots-remote.mjs [--unpublished]
//   --unpublished: the test product is hidden from the public (safe on production); the public page itself is then not checked.
// Always removes the test product (and its screenshots) at the end.
import { createRequire } from "node:module";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE, AE = process.env.ADMIN_EMAIL, AP = process.env.ADMIN_PASSWORD, UNPUB = process.argv.includes("--unpublished");
if (!BASE || !AE || !AP) throw new Error("BASE, ADMIN_EMAIL and ADMIN_PASSWORD are required");
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const tag = Date.now().toString().slice(-6), slug = `zz-shot-check-${tag}`, NAME = `ZZ Shot Check ${tag}`;
const dir = mkdtempSync(join(tmpdir(), "shots-"));
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const f = (n, buf) => { const p = join(dir, n); writeFileSync(p, buf); return p; };
const good1 = f("one.png", PNG), good2 = f("two.png", PNG), fakePng = f("fake.png", Buffer.from("this is not an image at all, just text")), svg = f("x.svg", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>')), big = f("big.png", Buffer.concat([PNG, Buffer.alloc(5.5 * 1024 * 1024)]));
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext({ viewport: { width: 1366, height: 1000 } }); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message.slice(0, 90))); p.on("dialog", (d) => d.accept());
const go = async (pg, path) => { await pg.goto(BASE + path, { waitUntil: "load" }); await pg.waitForTimeout(900); };
const thumbs = () => p.locator("#screenshots-admin ul li img");
let pid = null;
try {
  await go(p, "/admin/login"); await p.fill("#email", AE); await p.fill("#password", AP); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/admin\/?$/, { timeout: 30000 });
  await go(p, "/admin/r/products/new");
  ok((await p.locator("#screenshots-admin").innerText()).includes("Save the product first"), "new product form: screenshots panel tells you to save first");
  await p.fill("#f-slug", slug); await p.selectOption("#f-product_type", "saas"); await p.selectOption("#f-status", "available"); await p.selectOption("#f-cta_mode", "contact"); await p.selectOption("#f-icon_key", "cube");
  if (!UNPUB) await p.check("input[name=published]"); await p.fill("#tr-en-name", NAME); await p.fill("#tr-en-tagline", "Shot check"); await p.fill("#tr-en-short", "Temporary product used to verify screenshots.");
  await p.selectOption("#f-pricing_model", "contact"); await p.locator("form button.btn-primary", { hasText: "Save" }).click(); await p.waitForTimeout(2500);
  pid = (p.url().match(/products\/([0-9a-f-]{36})/) || [])[1]; ok(!!pid, "product created");
  ok(await p.locator("#shot-files").count() === 1, "edit form has the screenshot upload field");

  await p.setInputFiles("#shot-files", [good1, good2]); await p.waitForTimeout(2500);
  ok(await thumbs().count() === 2, "two screenshots uploaded and listed in the form");
  const srcs = await thumbs().evaluateAll((a) => a.map((x) => x.getAttribute("src")));
  ok(srcs.every((s) => /^\/media\/[0-9a-f-]{36}$/.test(s)), "screenshots are served from /media/<id>");
  const r = await ctx.request.get(BASE + srcs[0]); ok(r.status() === 200 && r.headers()["content-type"] === "image/png" && (await r.body()).equals(PNG), "public /media URL returns the exact image with the right type");
  ok((await ctx.request.get(BASE + "/media/not-a-real-id")).status() === 404, "unknown media id → 404");

  await p.setInputFiles("#shot-files", [fakePng]); await p.waitForTimeout(1500);
  ok(/not a PNG, JPEG, WebP or GIF/.test(await p.locator("#screenshots-admin [role=status]").last().innerText()) && await thumbs().count() === 2, "a text file renamed .png is rejected");
  await p.setInputFiles("#shot-files", [svg]); await p.waitForTimeout(1500);
  ok(await thumbs().count() === 2, "SVG is rejected");
  await p.setInputFiles("#shot-files", [big]); await p.waitForTimeout(1500);
  ok(/larger than 5 MB/.test(await p.locator("#screenshots-admin [role=status]").last().innerText()) && await thumbs().count() === 2, "an image over 5 MB is rejected");
  const anon = await b.newContext(); ok((await anon.request.put(`${BASE}/api/admin/media?product=${pid}`, { data: PNG })).status() === 403, "anonymous upload is refused (403)");
  ok((await anon.request.delete(`${BASE}/api/admin/media?id=00000000-0000-0000-0000-000000000000`)).status() === 403, "anonymous delete is refused (403)"); await anon.close();

  if (!UNPUB) {
    const s = await ctx.newPage(); await go(s, `/en/products/${slug}`);
    const imgs = await s.locator("#screenshots img").evaluateAll((a) => a.map((x) => x.getAttribute("src")));
    ok(imgs.length === 2 && imgs.join() === srcs.join(), "product page shows both screenshots, in upload order");
    ok(await s.locator("section.hero-bg img").first().getAttribute("src") === srcs[0], "the first screenshot is also shown in the page header");
    ok((await s.locator("#screenshots img").first().getAttribute("alt")).includes(NAME), "screenshots have alt text (product name fallback)");
    const loaded = await s.locator("#screenshots img").evaluateAll((a) => a.every((x) => x.complete && x.naturalWidth > 0)); ok(loaded, "screenshots render (decoded) in the browser");
    const fr = await ctx.newPage(); await go(fr, `/fr/products/${slug}`); ok(await fr.locator("#screenshots img").count() === 2, "French page shows them too"); await fr.close();
    await s.close();
  }
  await thumbs().first().locator("xpath=..").getByRole("button", { name: "Remove" }).click(); await p.waitForTimeout(2000);
  ok(await thumbs().count() === 1, "removing a screenshot updates the form");
  // Several server processes / an edge cache may serve the old copy for up to ~a minute: wait for it to settle.
  const until = async (fn, ms = 100000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 5000)); } return false; };
  ok(await until(async () => (await ctx.request.get(`${BASE}${srcs[0]}?x=${Date.now()}`)).status() === 404), "removed screenshot is no longer served (within ~1 min)");
  if (!UNPUB) { ok(await until(async () => { const s = await ctx.newPage(); await go(s, `/en/products/${slug}`); const n = await s.locator("#screenshots img").count(); await s.close(); return n === 1; }), "product page shows the remaining screenshot (within ~1 min)"); }
  ok(errs.length === 0, `no page errors ${errs.join(" | ")}`);
} finally {
  if (pid) { await go(p, `/admin/r/products/${pid}`); await p.getByRole("button", { name: "Delete" }).click(); await p.waitForTimeout(2500); await go(p, "/admin/r/products"); ok(!(await p.locator("table").innerText()).includes(NAME), "test product deleted (cleanup)"); }
}
await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
