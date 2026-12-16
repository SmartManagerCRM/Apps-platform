// Product form "Free trial (days)" + "Pricing page" link → product page, using only the website + admin UI (local, staging, production).
// Run: BASE=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/trial-pricing-remote.mjs [--unpublished]
//   --unpublished: hidden test product (safe on production); the public page is then not checked. Always deletes the test product.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE, AE = process.env.ADMIN_EMAIL, AP = process.env.ADMIN_PASSWORD, UNPUB = process.argv.includes("--unpublished");
if (!BASE || !AE || !AP) throw new Error("BASE, ADMIN_EMAIL and ADMIN_PASSWORD are required");
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const tag = Date.now().toString().slice(-6), slug = `zz-trial-check-${tag}`, NAME = `ZZ Trial Check ${tag}`;
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext({ viewport: { width: 1366, height: 1000 } }); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message.slice(0, 90))); p.on("dialog", (d) => d.accept());
const go = async (pg, path) => { await pg.goto(BASE + path, { waitUntil: "load" }); await pg.waitForTimeout(900); };
const save = async () => { await p.locator("form button.btn-primary", { hasText: "Save" }).click(); await p.waitForTimeout(2500); };
const flash = async () => (await p.locator("main [role=alert]").first().innerText().catch(() => "")).trim();
const until = async (fn, ms = 100000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 5000)); } return false; };
const pageText = async (path) => { const s = await ctx.newPage(); await go(s, path); const t = await s.locator("main").evaluate((m) => m.textContent); const hero = await s.locator("section.hero-bg a", { hasText: /Pricing|Tarifs|الأسعار/ }).first().getAttribute("href").catch(() => null); await s.close(); return { t, hero }; };
let pid = null;
try {
  await go(p, "/admin/login"); await p.fill("#email", AE); await p.fill("#password", AP); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/admin\/?$/, { timeout: 30000 });
  // an invalid save redirects back with a message and a blank form, so every attempt starts from a freshly filled form
  const fill = async (trial, url) => {
    await go(p, "/admin/r/products/new");
    await p.fill("#f-slug", slug); await p.selectOption("#f-product_type", "saas"); await p.selectOption("#f-status", "available"); await p.selectOption("#f-cta_mode", "visit"); await p.selectOption("#f-icon_key", "cube");
    if (!UNPUB) await p.check("input[name=published]"); await p.fill("#tr-en-name", NAME); await p.fill("#tr-en-tagline", "Trial check"); await p.fill("#tr-en-short", "Temporary product used to verify trial days and the pricing link.");
    await p.fill("#f-external_url", "https://example.com/"); await p.selectOption("#f-pricing_model", "subscription");
    await p.evaluate(() => { const e = document.querySelector("#f-trial_days"); e.removeAttribute("min"); e.removeAttribute("max"); e.step = "any"; }); // let the SERVER validate
    await p.fill("#f-trial_days", trial); await p.fill("#f-pricing_url", url); await save();
  };
  await go(p, "/admin/r/products/new");
  ok(await p.locator("#f-trial_days").count() === 1 && await p.locator("#f-pricing_url").count() === 1, "product form has “Free trial (days)” and “Pricing page” fields");
  const OKURL = "https://example.com/{lang}/pricing";
  await fill("0", OKURL); ok(/between 1 and 365/.test(await flash()), "0 trial days is rejected");
  await fill("1.5", OKURL); ok(/whole number/.test(await flash()), "1.5 trial days is rejected (whole numbers only)");
  await fill("400", OKURL); ok(/between 1 and 365/.test(await flash()), "400 trial days is rejected (1–365)");
  await fill("14", "http://insecure.example.com/pricing"); ok(/https/.test(await flash()), "a non-https pricing link is rejected");
  await fill("14", OKURL);
  pid = (p.url().match(/products\/([0-9a-f-]{36})/) || [])[1]; ok(!!pid && /saved=1/.test(p.url()), "product saved with 14 trial days and a pricing link");
  ok(await p.inputValue("#f-trial_days") === "14" && await p.inputValue("#f-pricing_url") === "https://example.com/{lang}/pricing", "edit form shows the saved values");
  if (!UNPUB) {
    let r;
    ok(await until(async () => { r = await pageText(`/en/products/${slug}`); return /Try it free for 14 days/.test(r.t); }), "EN page: “Try it free for 14 days”");
    ok(r.hero === "https://example.com/en/pricing", `Pricing button opens the product's own pricing page in English (${r.hero})`);
    ok(/Plans and pricing for this product are shown on its own website/.test(r.t) && !/Contact us for a quote/.test(r.t), "pricing section points to the product's website (no contact-for-quote)");
    r = await pageText(`/fr/products/${slug}`); ok(/Essayez-le gratuitement pendant 14 jours/.test(r.t) && r.hero === "https://example.com/fr/pricing", "FR page: trial text and /fr/ pricing link");
    r = await pageText(`/ar/products/${slug}`); ok(/جرّبه مجانًا لمدة 14 يومًا/.test(r.t) && r.hero === "https://example.com/ar/pricing", "AR page: trial text and /ar/ pricing link");
    // clearing both fields removes the trial text and restores the in-page Pricing anchor
    await go(p, `/admin/r/products/${pid}`); await p.fill("#f-trial_days", ""); await p.fill("#f-pricing_url", ""); await save();
    ok(/saved=1/.test(p.url()), "empty trial + empty link saves (both optional)");
    ok(await until(async () => { r = await pageText(`/en/products/${slug}`); return !/Try it free/.test(r.t) && r.hero === "#pricing"; }), "cleared: no trial text, Pricing button is the in-page anchor again");
  }
  ok(errs.length === 0, `no page errors ${errs.join(" | ")}`);
} finally {
  if (pid) { await go(p, `/admin/r/products/${pid}`); await p.getByRole("button", { name: "Delete" }).click(); await p.waitForTimeout(2500); await go(p, "/admin/r/products"); ok(!(await p.locator("table").innerText()).includes(NAME), "test product deleted (cleanup)"); }
}
await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
