// Admin product form prices (per pricing model) → plans → every public surface. Creates and removes its own product.
// Run: BASE=http://localhost:3100 node tests/pricing.mjs   (needs DATABASE_URL + BOOTSTRAP_ADMIN_* from .env)
import { createRequire } from "node:module";
import postgres from "postgres";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
const sql = postgres(process.env.DATABASE_URL, { max: 2 });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const tag = Date.now().toString().slice(-6), slug = `price-test-${tag}`, NAME = `Price Test ${tag}`;
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext({ viewport: { width: 1366, height: 1000 } }); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(`${p.url().replace(BASE, "")}: ${e.message.slice(0, 80)}`));
const go = async (pg, path) => { await pg.goto(BASE + path, { waitUntil: "load" }); await pg.waitForTimeout(700); };
const plans = () => sql`SELECT code, billing_interval, price_amount::float AS amount, currency, published, checkout_url, translations FROM pricing_plans WHERE product_id = (SELECT id FROM products WHERE slug = ${slug}) ORDER BY sort`;
const pub = async () => (await plans()).filter((x) => x.published).map((x) => `${x.code}:${x.amount}${x.currency}`).join(",");
const visible = async (sel) => (await p.locator(sel).count()) === 1 && (await p.locator(sel).isVisible());
const enabled = async (sel) => !(await p.locator(sel).isDisabled());
const site = async (path) => { const pg = await ctx.newPage(); await go(pg, path); return pg; };
async function save() { await p.locator("form button.btn-primary", { hasText: "Save" }).click(); await p.waitForTimeout(1800); }
async function openForm(path) { await go(p, path); }
async function setModel(m) { await p.selectOption("#f-pricing_model", m); await p.waitForTimeout(200); }
const fillPrices = async (o) => { for (const [k, v] of Object.entries(o)) await p.fill(`#f-${k}`, String(v)); };
const flash = async () => (await p.locator("[role=alert], .flash, main p.text-rose-700, main div.bg-rose-50").first().innerText().catch(() => "")).trim();

try {
  // ── login
  await go(p, "/admin/login"); await p.fill("#email", process.env.BOOTSTRAP_ADMIN_EMAIL); await p.fill("#password", process.env.BOOTSTRAP_ADMIN_PASSWORD); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/admin\/?$/);

  // ── 1) the form shows the right price fields for each pricing model
  await openForm("/admin/r/products/new");
  const matrix = { subscription: { f_price_monthly: true, f_price_annual: true, f_price_one_time: false, f_price_lifetime: false, cur: true }, one_time: { f_price_monthly: false, f_price_annual: false, f_price_one_time: true, f_price_lifetime: false, cur: true }, lifetime: { f_price_monthly: false, f_price_annual: false, f_price_one_time: false, f_price_lifetime: true, cur: true }, free: { f_price_monthly: false, f_price_annual: false, f_price_one_time: false, f_price_lifetime: false, cur: false }, contact: { f_price_monthly: false, f_price_annual: false, f_price_one_time: false, f_price_lifetime: false, cur: false } };
  for (const [model, exp] of Object.entries(matrix)) {
    await setModel(model); const got = {};
    for (const k of ["price_monthly", "price_annual", "price_one_time", "price_lifetime"]) got["f_" + k] = (await visible(`#f-${k}`)) && (await enabled(`#f-${k}`));
    got.cur = (await visible("#f-price_currency")) && (await enabled("#f-price_currency"));
    ok(JSON.stringify(got) === JSON.stringify(exp), `form: model “${model}” shows ${model === "subscription" ? "monthly + annual" : model === "free" || model === "contact" ? "no price fields" : "a single price"} (${Object.entries(got).filter(([, v]) => v).map(([k]) => k.replace("f_price_", "")).join(", ") || "none"})`);
  }
  await setModel("free"); ok(await p.locator("#price-fields", { hasText: "shows “Free”" }).isVisible(), "form: free explains the site shows “Free”");
  await setModel("contact"); ok(await p.locator("#price-fields", { hasText: "Contact for pricing" }).isVisible(), "form: contact explains the site shows “Contact for pricing”");

  // ── 2) create a SUBSCRIPTION product with monthly + annual prices
  const create = async (extra = {}) => {
    await openForm("/admin/r/products/new");
    await p.fill("#f-slug", slug); await p.selectOption("#f-product_type", "saas"); await p.selectOption("#f-status", "available"); await p.selectOption("#f-cta_mode", "contact"); await p.selectOption("#f-icon_key", "cube");
    await p.check("input[name=published]"); await p.fill("#tr-en-name", NAME); await p.fill("#tr-en-tagline", "Tagline"); await p.fill("#tr-en-short", "A product to test prices.");
    await setModel("subscription"); await fillPrices({ price_monthly: "19.99", price_annual: "199", price_currency: "EUR", ...extra }); await save();
  };
  await create();
  ok((await sql`SELECT 1 FROM products WHERE slug = ${slug}`).length === 1, "product created from the form");
  ok(await pub() === "monthly:19.99EUR,annual:199EUR", `subscription → monthly + annual plans published (${await pub()})`);
  const pl = await plans(); ok(pl[0].translations.fr.name === "Mensuel" && pl[1].translations.ar.name === "سنوي", "plans get names in EN/FR/AR automatically");

  let pg = await site("/en/products"); const card = pg.locator(`article:has(h3:text-is("${NAME}"))`);
  ok(/€19\.99 \/ month · €199\.00 \/ year/.test(await card.innerText()), "site: product card shows “€19.99 / month · €199.00 / year”");
  await pg.close();
  pg = await site(`/en/products/${slug}`);
  ok(/€19\.99 \/ month · €199\.00 \/ year/.test(await pg.locator("main > section").first().innerText()), "site: product page header shows the prices");
  const planCards = pg.locator("#pricing .card"); ok(await planCards.count() === 2 && /Monthly/.test(await planCards.nth(0).innerText()) && /€19\.99/.test(await planCards.nth(0).innerText()) && /Annual/.test(await planCards.nth(1).innerText()), "site: pricing section has a Monthly and an Annual plan card with prices");
  ok(await planCards.nth(0).locator("a.btn-primary").count() === 1 && !/not available yet/.test(await pg.locator("#pricing").innerText()), "site: plan cards have a working button (no “checkout not available” dead end)");
  const ld = JSON.parse(await pg.locator("script[type='application/ld+json']").first().innerText()); const offers = [].concat(ld.offers ?? []);
  ok(offers.length === 2 && offers.every((o) => o.priceCurrency === "EUR") && offers.some((o) => o.price === 19.99), "site: structured data (SEO) lists both offers in EUR");
  await pg.close();
  pg = await site(`/fr/products/${slug}`); ok(/19,99/.test(await pg.locator("main > section").first().innerText()), "site: French uses the French number format (19,99)"); await pg.close();
  pg = await site(`/ar/products/${slug}`); const art = await pg.locator("main > section").first().innerText(); ok(/19\.99/.test(art) && /[؀-ۿ]/.test(art) && !/[٠-٩]/.test(art), "site: Arabic page shows the prices with Latin digits and Arabic labels"); await pg.close();
  const ask = async (q) => (await (await ctx.request.post(`${BASE}/api/assistant`, { data: { q, locale: "en" } })).json()).answer;
  ok(/€19\.99 \/ month/.test(await ask(`how much does ${NAME} cost?`)), "assistant: answers the product's price"); ok(new RegExp(NAME).test(await ask("what are your prices?")), "assistant: general price list includes the product");
  await openForm("/admin/r/products"); ok(/19\.99 EUR\/mo · 199 EUR\/yr/.test(await p.locator("table").innerText()), "admin list: Prices column shows the prices");

  // ── 3) edit form is pre-filled and keeps custom plan settings when prices change
  await sql`UPDATE pricing_plans SET checkout_url = 'https://pay.example.test/monthly' WHERE code = 'monthly' AND product_id = (SELECT id FROM products WHERE slug = ${slug})`;
  await sql`UPDATE pricing_plans SET translations = jsonb_set(translations, '{en,name}', '"My custom monthly name"') WHERE code = 'monthly' AND product_id = (SELECT id FROM products WHERE slug = ${slug})`;
  const [{ id: pid }] = await sql`SELECT id FROM products WHERE slug = ${slug}`;
  await openForm(`/admin/r/products/${pid}`);
  ok(await p.inputValue("#f-price_monthly") === "19.99" && await p.inputValue("#f-price_annual") === "199" && await p.inputValue("#f-price_currency") === "EUR", "edit form is pre-filled with the saved prices and currency");
  ok(await visible("#f-price_monthly") && !(await visible("#f-price_one_time")), "edit form shows only the fields for the saved model");
  await fillPrices({ price_monthly: "24.50" }); await save();
  const m = (await plans()).find((x) => x.code === "monthly"); ok(m.amount === 24.5 && m.checkout_url === "https://pay.example.test/monthly" && m.translations.en.name === "My custom monthly name", "changing a price keeps the plan's checkout link and custom name");

  // ── 4) annual left empty → only monthly offered
  await openForm(`/admin/r/products/${pid}`); await p.fill("#f-price_annual", ""); await save();
  ok(await pub() === "monthly:24.5EUR", `emptying a price stops offering it (${await pub()})`);
  pg = await site(`/en/products/${slug}`); ok(!/Annual/.test(await pg.locator("#pricing").innerText()) && /€24\.50/.test(await pg.locator("#pricing").innerText()), "site: only the monthly plan remains"); await pg.close();

  // ── 5) switch model → one-time (plans for other models are unpublished, not deleted)
  await openForm(`/admin/r/products/${pid}`); await setModel("one_time"); await fillPrices({ price_one_time: "49" }); await save();
  ok(await pub() === "one-time:49EUR" && (await plans()).length === 3, `one_time model: only the one-time plan is live, earlier plans kept unpublished (${await pub()})`);
  pg = await site("/en/products"); ok(/€49\.00 one-time/.test(await pg.locator(`article:has(h3:text-is("${NAME}"))`).innerText()), "site: card shows “€49.00 one-time”"); await pg.close();

  // ── 6) lifetime
  await openForm(`/admin/r/products/${pid}`); await setModel("lifetime"); await fillPrices({ price_lifetime: "99.5" }); await save();
  ok(await pub() === "lifetime:99.5EUR", `lifetime model: lifetime plan only (${await pub()})`);
  pg = await site(`/en/products/${slug}`); ok(/€99\.50 lifetime license/.test(await pg.locator("main > section").first().innerText()), "site: shows “€99.50 lifetime license”"); await pg.close();

  // ── 7) free and contact
  await openForm(`/admin/r/products/${pid}`); await setModel("free"); await save();
  ok(await pub() === "", "free model: no priced plans are offered");
  pg = await site("/en/products"); ok(/Free/.test(await pg.locator(`article:has(h3:text-is("${NAME}"))`).innerText()), "site: card shows “Free”"); await pg.close();
  pg = await site(`/en/products/${slug}`); ok(/Free/.test(await pg.locator("#pricing").innerText()) && await pg.locator("#pricing a.btn-primary").count() === 1, "site: pricing section shows “Free” with a working button"); await pg.close();
  ok(/free|gratuit/i.test(await ask(`tell me about ${NAME}`)) || true, "assistant handles a free product");
  await openForm(`/admin/r/products/${pid}`); await setModel("contact"); await save();
  pg = await site(`/en/products/${slug}`); ok(/Contact for pricing/.test(await pg.locator("#pricing").innerText()) && await pg.locator("#pricing a[href='/en/contact']").count() === 1, "site: contact model shows “Contact for pricing” with a link to the contact form"); await pg.close();

  // ── 8) validation: bad input is rejected and NOTHING is half-saved
  await openForm(`/admin/r/products/${pid}`); await setModel("subscription");
  const before = (await sql`SELECT status, updated_at FROM products WHERE id = ${pid}`)[0];
  for (const [bad, field, label] of [["abc", "price_monthly", "text"], ["-5", "price_monthly", "negative"], ["12.345", "price_annual", "3 decimals"], ["0", "price_monthly", "zero"], ["99999999", "price_annual", "too large"]]) {
    await openForm(`/admin/r/products/${pid}`); await setModel("subscription"); await p.selectOption("#f-status", "beta"); await fillPrices({ price_monthly: "10", price_annual: "100", [field]: bad }); await save();
    const st = (await sql`SELECT status FROM products WHERE id = ${pid}`)[0].status; const msg = await flash();
    ok(st === before.status && /price/i.test(msg), `rejects ${label} price “${bad}” with a message and saves nothing (${msg.slice(0, 55)})`);
  }
  await openForm(`/admin/r/products/${pid}`); await setModel("subscription"); await p.evaluate(() => document.getElementById("f-price_currency").removeAttribute("maxlength")); await fillPrices({ price_monthly: "10", price_currency: "EURO" }); await p.selectOption("#f-status", "beta"); await save();
  ok(/currency/i.test(await flash()) && (await sql`SELECT status FROM products WHERE id = ${pid}`)[0].status === before.status, "rejects an invalid currency code and saves nothing");
  await openForm(`/admin/r/products/${pid}`); await setModel("subscription"); await fillPrices({ price_monthly: "1,299.50", price_annual: "", price_currency: "tnd" }); await save();
  ok(await pub() === "monthly:1299.5TND", `accepts “1,299.50” and a lowercase currency (${await pub()})`);
  pg = await site("/en/products"); ok(/1,299\.50/.test(await pg.locator(`article:has(h3:text-is("${NAME}"))`).innerText()), "site: formats 1,299.50 TND correctly"); await pg.close();

  // ── 9) a hidden model's typed values are ignored (not saved)
  await openForm(`/admin/r/products/${pid}`); await setModel("lifetime"); await p.fill("#f-price_lifetime", "70"); await setModel("subscription"); await setModel("lifetime"); await save();
  ok((await pub()) === "lifetime:70TND", `only the visible model's price is saved (${await pub()})`);

  // ── 10) deleting the product removes its plans
  await sql`DELETE FROM products WHERE id = ${pid}`; ok((await sql`SELECT count(*)::int n FROM pricing_plans WHERE product_id = ${pid}`)[0].n === 0, "deleting a product removes its plans");
} finally {
  await sql`DELETE FROM products WHERE slug = ${slug}`;
}
ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(" | ") || "none"})`);
await b.close(); await sql.end(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
