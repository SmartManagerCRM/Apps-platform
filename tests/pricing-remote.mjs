// Admin price fields → public site, using ONLY the website + admin UI (works against staging/production, no DB access).
// Run: BASE=https://staging.smartmanager.me ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/pricing-remote.mjs [--unpublished]
//   --unpublished: creates the test product unpublished (nothing public), checks only admin behaviour — safe for production.
// Always deletes the test product through the admin UI at the end.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE, AE = process.env.ADMIN_EMAIL, AP = process.env.ADMIN_PASSWORD; const UNPUB = process.argv.includes("--unpublished");
if (!BASE || !AE || !AP) throw new Error("BASE, ADMIN_EMAIL and ADMIN_PASSWORD are required");
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const tag = Date.now().toString().slice(-6), slug = `zz-price-check-${tag}`, NAME = `ZZ Price Check ${tag}`;
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 1000 } }); const p = await ctx.newPage(); p.on("dialog", (d) => d.accept());
const go = async (pg, path) => { await pg.goto(BASE + path, { waitUntil: "load" }); await pg.waitForTimeout(900); };
const save = async () => { await p.locator("form button.btn-primary", { hasText: "Save" }).click(); await p.waitForTimeout(2500); };
const flash = async () => (await p.locator("main [role=alert]").first().innerText().catch(() => "")).trim();
const site = async (path) => { const pg = await ctx.newPage(); await go(pg, path); return pg; };
let pid = null;
try {
  await go(p, "/admin/login"); await p.fill("#email", AE); await p.fill("#password", AP); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/admin\/?$/, { timeout: 30000 });
  // form behaviour
  await go(p, "/admin/r/products/new");
  const vis = async (k) => (await p.locator(`#f-${k}`).isVisible()) && !(await p.locator(`#f-${k}`).isDisabled());
  await p.selectOption("#f-pricing_model", "subscription"); ok(await vis("price_monthly") && await vis("price_annual") && !(await vis("price_one_time")), "form: subscription → monthly + annual");
  await p.selectOption("#f-pricing_model", "one_time"); ok(await vis("price_one_time") && !(await vis("price_monthly")), "form: one-time → one price");
  await p.selectOption("#f-pricing_model", "lifetime"); ok(await vis("price_lifetime") && !(await vis("price_one_time")), "form: lifetime → one price");
  await p.selectOption("#f-pricing_model", "free"); ok(!(await vis("price_monthly")) && !(await vis("price_lifetime")), "form: free → no price fields");
  // create
  await p.fill("#f-slug", slug); await p.selectOption("#f-product_type", "saas"); await p.selectOption("#f-status", "available"); await p.selectOption("#f-cta_mode", "contact"); await p.selectOption("#f-icon_key", "cube");
  if (!UNPUB) await p.check("input[name=published]"); await p.fill("#tr-en-name", NAME); await p.fill("#tr-en-tagline", "Price check"); await p.fill("#tr-en-short", "Temporary product used to verify prices.");
  await p.selectOption("#f-pricing_model", "subscription"); await p.fill("#f-price_monthly", "19.99"); await p.fill("#f-price_annual", "199"); await p.fill("#f-price_currency", "EUR"); await save();
  pid = (p.url().match(/products\/([0-9a-f-]{36})/) || [])[1]; ok(!!pid && /saved=1/.test(p.url()), "product created with prices");
  await go(p, "/admin/r/products"); ok(/19\.99 EUR\/mo · 199 EUR\/yr/.test(await p.locator("table").innerText()), "admin list: Prices column shows “19.99 EUR/mo · 199 EUR/yr”");
  await go(p, `/admin/r/products/${pid}`); ok(await p.inputValue("#f-price_monthly") === "19.99" && await p.inputValue("#f-price_annual") === "199" && await p.inputValue("#f-price_currency") === "EUR", "edit form is pre-filled with the saved prices");
  // validation
  await p.fill("#f-price_monthly", "abc"); await save(); ok(/price/i.test(await flash()), `invalid price is rejected with a message (${(await flash()).slice(0, 50)})`);
  if (!UNPUB) {
    const planCards = async () => { const pg = await site(`/en/products/${slug}`); const t = { hero: await pg.locator("main > section").first().innerText(), pricing: await pg.locator("#pricing").innerText(), cards: await pg.locator("#pricing .card").count(), btn: await pg.locator("#pricing .card a.btn-primary, #pricing a.btn-primary").count() }; await pg.close(); return t; };
    let pg = await site("/en/products"); ok(/€19\.99 \/ month · €199\.00 \/ year/.test(await pg.locator(`article:has(h3:text-is("${NAME}"))`).innerText()), "site: card shows “€19.99 / month · €199.00 / year”"); await pg.close();
    let t = await planCards(); ok(/€19\.99 \/ month · €199\.00 \/ year/.test(t.hero) && t.cards === 2 && /Monthly/.test(t.pricing) && /Annual/.test(t.pricing) && t.btn >= 2, "site: product page shows both plan cards with prices and buttons");
    pg = await site(`/fr/products/${slug}`); ok(/19,99/.test(await pg.locator("main > section").first().innerText()), "site: French number format"); await pg.close();
    pg = await site(`/ar/products/${slug}`); ok(/19\.99/.test(await pg.locator("main > section").first().innerText()), "site: Arabic page shows the price"); await pg.close();
    const ld = await (async () => { const q = await site(`/en/products/${slug}`); const j = JSON.parse(await q.locator("script[type='application/ld+json']").first().innerText()); await q.close(); return [].concat(j.offers ?? []); })(); ok(ld.length === 2 && ld[0].priceCurrency === "EUR", "site: structured data has 2 EUR offers");
    const ans = await (await ctx.request.post(`${BASE}/api/assistant`, { data: { q: `how much does ${NAME} cost?`, locale: "en" } })).json(); ok(/€19\.99 \/ month/.test(ans.answer), "assistant: answers the real price");
    // change to one-time
    await go(p, `/admin/r/products/${pid}`); await p.selectOption("#f-pricing_model", "one_time"); await p.fill("#f-price_one_time", "49"); await save();
    t = await planCards(); ok(/€49\.00 one-time/.test(t.hero) && !/Annual/.test(t.pricing) && t.cards === 1, `site: switching to one-time updates the page and drops the subscription plans${/€49\.00 one-time/.test(t.hero) && !/Annual/.test(t.pricing) && t.cards === 1 ? "" : ` [saw hero="${t.hero.replace(/\s+/g, " ").slice(0, 160)}" cards=${t.cards} pricing="${t.pricing.replace(/\s+/g, " ").slice(0, 120)}"]`}`);
    // free / contact
    await go(p, `/admin/r/products/${pid}`); await p.selectOption("#f-pricing_model", "free"); await save(); t = await planCards(); ok(/Free/.test(t.pricing) && t.btn >= 1, "site: free model shows “Free” with a button");
    await go(p, `/admin/r/products/${pid}`); await p.selectOption("#f-pricing_model", "contact"); await save(); t = await planCards(); ok(/Contact for pricing/.test(t.pricing), "site: contact model shows “Contact for pricing”");
  } else {
    const r = await ctx.request.get(`${BASE}/en/products/${slug}`); ok(r.status() === 404, "unpublished test product is not visible to the public");
  }
} finally {
  if (pid) { await go(p, `/admin/r/products/${pid}`); await p.getByRole("button", { name: "Delete" }).click(); await p.waitForTimeout(2500); await go(p, "/admin/r/products"); ok(!(await p.locator("table").innerText()).includes(NAME), "test product deleted (cleanup)"); }
}
await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
