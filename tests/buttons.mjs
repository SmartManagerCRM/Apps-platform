// Product buttons: Download / Visit / Contact / Notify me actually do what they say (real downloads, real navigation).
// Run: BASE=http://localhost:3100 node tests/buttons.mjs   (needs DATABASE_URL + BOOTSTRAP_ADMIN_* from .env; restores all data it changes)
// External download hosts are stubbed in the browser (downloads.example.test) so the test is deterministic and offline-safe.
import { createRequire } from "node:module";
import postgres from "postgres";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
const sql = postgres(process.env.DATABASE_URL, { max: 2 });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const SLUGS = ["smartmanager-loyalty", "smartmanager-installments", "smartmanager-clinic", "smartmanager-ai-ordering-assistant"];
const saved = await sql`SELECT slug, status, cta_mode, external_url FROM products WHERE slug IN ${sql(SLUGS)}`;
const tag = Date.now(); let dlId = null, dwId = null;
// Page cache purge exactly like an admin edit (re-save the settings form)
async function purge() {
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto(BASE + "/admin/login", { waitUntil: "load" }); await p.waitForTimeout(900); await p.fill("#email", process.env.BOOTSTRAP_ADMIN_EMAIL); await p.fill("#password", process.env.BOOTSTRAP_ADMIN_PASSWORD); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/admin\/?$/);
  await p.goto(BASE + "/admin/settings", { waitUntil: "load" }); await p.waitForTimeout(800); await p.getByRole("button", { name: "Save" }).first().click(); await p.waitForTimeout(1500); await ctx.close();
}
const b = await chromium.launch(); const errs = [];

const stub = async (ctx) => ctx.route("https://downloads.example.test/**", (r) => r.fulfill({ status: 200, headers: { "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${r.request().url().split("/").pop()}"` }, body: "APK-BYTES" }));
const newPage = async (vp = { width: 1366, height: 900 }) => { const ctx = await b.newContext({ viewport: vp, acceptDownloads: true }); await stub(ctx); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return { ctx, p }; };
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: "load" }); await p.waitForTimeout(900); };
const clickDownloads = async (p, loc) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 15000 }).catch(() => null), loc.click()]); return d; };

try {
  // ── scenario data (mirrors what an admin can really enter)
  await sql`UPDATE products SET status = 'available', cta_mode = 'download', external_url = 'https://downloads.example.test/SmartManagerLoyalty.apk' WHERE slug = 'smartmanager-loyalty'`;        // link on the product
  await sql`UPDATE products SET status = 'available', cta_mode = 'download', external_url = NULL WHERE slug = 'smartmanager-installments'`;                                                      // file in Downloads module
  await sql`UPDATE products SET status = 'available', cta_mode = 'download', external_url = NULL WHERE slug = 'smartmanager-clinic'`;                                                            // nothing to download yet
  await sql`UPDATE products SET status = 'available', cta_mode = 'download', external_url = 'http://insecure.example.test/app.apk' WHERE slug = 'smartmanager-ai-ordering-assistant'`;            // insecure http link
  const [inst] = await sql`SELECT id FROM products WHERE slug = 'smartmanager-installments'`;
  [{ id: dlId }] = await sql`INSERT INTO downloads (product_id, slug, access, published, translations) VALUES (${inst.id}, ${"btn-" + tag}, 'public', true, ${sql.json({ en: { title: "Android app" } })}) RETURNING id`;
  [{ id: dwId }] = await sql`INSERT INTO download_versions (download_id, version, os, external_url, published) VALUES (${dlId}, '1.0.0', 'android', 'https://downloads.example.test/SmartManagerInstallments.apk', true) RETURNING id`;
  await purge();

  const { ctx: c0, p: p0 } = await newPage();
  // ── 1) link entered on the product → the Download button downloads that file (cards, product page hero, sidebar)
  let { ctx, p } = await newPage(); await go(p, "/en/products");
  const card = p.locator("article:has(h3:text-is('SmartManager Loyalty'))"); const cbtn = card.getByRole("link", { name: "Download" });
  ok(await cbtn.count() === 1 && await cbtn.getAttribute("href") === "https://downloads.example.test/SmartManagerLoyalty.apk" && await cbtn.getAttribute("download") !== null, "product card: Download button points at the link entered on the product");
  let d = await clickDownloads(p, cbtn); ok(d && d.suggestedFilename() === "SmartManagerLoyalty.apk", `product card: clicking Download downloads the file (${d?.suggestedFilename() ?? "nothing happened"})`);
  ok(/\/en\/products$/.test(p.url()), "…without navigating away from the page");
  await go(p, "/en/products/smartmanager-loyalty"); const hero = p.locator("main a.btn-primary", { hasText: "Download" });
  ok(await hero.count() >= 2, `product page: hero and sidebar both have a Download button (${await hero.count()})`);
  for (const i of [0, 1]) { const dl = await clickDownloads(p, hero.nth(i)); ok(dl && dl.suggestedFilename() === "SmartManagerLoyalty.apk", `product page: Download button #${i + 1} downloads the file`); }
  ok(await p.locator("a[href='#downloads']").count() === 0, "no dead #downloads anchor when there is no downloads list");
  await ctx.close();

  // ── 2) file added in Admin → Downloads → button goes to the list, list button downloads
  ({ ctx, p } = await newPage()); await go(p, "/en/products/smartmanager-installments");
  const heroI = p.locator("main a.btn-primary", { hasText: "Download" }).first(); ok(await heroI.getAttribute("href") === "#downloads" || /#downloads$/.test(await heroI.getAttribute("href")), "Downloads-module product: hero button targets the downloads list");
  ok(await p.locator("#downloads").count() === 1, "…and that list exists on the page");
  await heroI.click(); await p.waitForTimeout(500); ok(await p.locator("#downloads").isVisible() && /#downloads$/.test(p.url()), "clicking it scrolls to the list");
  const rowBtn = p.locator("#downloads a[href^='/api/download/']"); ok(await rowBtn.count() === 1, "downloads list has a Download button for the version");
  const rr = await fetch(BASE + await rowBtn.first().getAttribute("href"), { redirect: "manual" });
  ok(rr.status === 302 && rr.headers.get("location") === "https://downloads.example.test/SmartManagerInstallments.apk", "list button → protected endpoint → 302 to the https file (what the browser then downloads)");
  ok((await sql`SELECT count(*)::int n FROM download_logs WHERE version_id = ${dwId} AND result = 'granted'`)[0].n >= 1, "the download is logged");
  await ctx.close();

  await go(p0, "/en/products/smartmanager-loyalty"); ok(await p0.locator("a:has-text('Open live product')").count() === 0, "download product: the file link is not ALSO shown as an \"Open live product\" button"); ok(await p0.locator("text=own platform").count() === 0, "download product: no \"runs on its own platform\" note for a file");
  // ── 3) nothing to download yet / insecure link → a working “Contact us”, never a dead button
  for (const [slug, name, why] of [["smartmanager-clinic", "SmartManager Clinic", "no link and no files"], ["smartmanager-ai-ordering-assistant", "SmartManager AI Ordering Assistant", "http:// (insecure) link"]]) {
    ({ ctx, p } = await newPage()); await go(p, `/en/products/${slug}`);
    const c = p.locator("main a.btn-primary", { hasText: "Contact us" }).first(); ok(await c.count() === 1 && !(await p.locator("main > section").first().locator("a[download]").count()), `${why}: Download falls back to “Contact us” (no download of an insecure URL)`);
    await c.click(); await p.waitForURL(/\/en\/contact\?subject=/); await p.waitForTimeout(600); ok(/Download: /.test(await p.inputValue("#c-subject")), `${why}: contact form opens with the subject prefilled`);
    await ctx.close();
  }

  // ── 4) every product button on every listing page: valid target, safe attributes, no dead anchors
  const pages = ["/en", "/en/products", "/en/ai-solutions", "/en/saas-solutions", ...SLUGS.map((s) => `/en/products/${s}`), "/en/products/smartmanager-ai-agent", "/fr/products", "/ar/products"];
  ({ ctx, p } = await newPage()); const seen = new Set(); let bad = [];
  for (const path of pages) {
    await go(p, path);
    const links = await p.$$eval("main a.btn, main a.btn-primary, main a.btn-outline, main a.btn-ghost-dark, main a.btn-sm", (as) => as.map((a) => ({ href: a.getAttribute("href"), target: a.target, rel: a.rel, dl: a.hasAttribute("download"), text: a.innerText.trim() })));
    const ids = await p.$$eval("[id]", (es) => es.map((e) => e.id));
    for (const l of links) {
      if (!l.href || l.href === "#") { bad.push(`${path}: empty link "${l.text}"`); continue; }
      if (l.href.startsWith("#")) { if (!ids.includes(l.href.slice(1))) bad.push(`${path}: "${l.text}" → ${l.href} (no such section)`); continue; }
      if (/^https?:/.test(l.href)) { if (!/^https:/.test(l.href)) bad.push(`${path}: "${l.text}" insecure ${l.href}`); if (!l.dl && l.target === "_blank" && !/noopener/.test(l.rel)) bad.push(`${path}: "${l.text}" missing rel=noopener`); continue; }
      if (/^(mailto|tel):/.test(l.href)) continue;
      const key = l.href.split("#")[0]; if (seen.has(key)) continue; seen.add(key);
      const r = await fetch(BASE + key, { redirect: "manual" }); if (r.status >= 400) bad.push(`${path}: "${l.text}" → ${l.href} = ${r.status}`);
    }
  }
  ok(bad.length === 0, `all product/CTA buttons on ${pages.length} pages have a valid target (${seen.size} internal links checked${bad.length ? "; PROBLEMS: " + bad.slice(0, 4).join(" | ") : ""})`);
  // ── 5) self-links are gone on product pages
  for (const s of SLUGS) { await go(p, `/en/products/${s}`); const self = await p.locator(`main a.btn-primary[href='/en/products/${s}']`).count(); if (self) { ok(false, `${s}: primary button links to its own page`); } }
  ok(true, "no product page has a primary button that merely links back to itself");
  await ctx.close();
} finally {
  if (dlId) await sql`DELETE FROM downloads WHERE id = ${dlId}`;
  for (const r of saved) await sql`UPDATE products SET status = ${r.status}, cta_mode = ${r.cta_mode}, external_url = ${r.external_url} WHERE slug = ${r.slug}`;
  await purge(); // show the restored data immediately (other suites read the same cached pages)
}
ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(" | ") || "none"})`);
await b.close(); await sql.end(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
