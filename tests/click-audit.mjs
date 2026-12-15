// Click audit: finds links that 404 and buttons / button-looking elements that do nothing.
// Run: BASE=https://smartmanager.me node tests/click-audit.mjs   (read-only: it never submits forms)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
const LOCALES = (process.env.LOCALES ?? "en").split(",");
const PATHS = process.env.PATHS !== undefined ? process.env.PATHS.split(",").map((x) => x.trim()) : ["", "/products", "/products/smartmanager-ai-agent", "/products/smartmanager-clinic", "/ai-solutions", "/saas-solutions", "/applications", "/about", "/contact", "/faq", "/terms", "/privacy", "/login", "/register", "/forgot-password"];
const problems = []; let checked = 0;
const flag = (where, what, why) => problems.push({ where, what: what.replace(/\s+/g, " ").slice(0, 70), why });

const b = await chromium.launch();
// Resilient navigation: retries, and does not require the network to ever be completely idle.
async function go(page, url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await page.goto(url, { waitUntil: "load", timeout: 45000 }); await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(700); return r; }
    catch (e) { if (i === 2) throw e; await page.waitForTimeout(1500); }
  }
}
const linkStatus = new Map();
async function checkHref(abs) {
  if (linkStatus.has(abs)) return linkStatus.get(abs);
  let s = 0;
  try { const r = await fetch(abs, { redirect: "manual", headers: { "user-agent": "click-audit" } }); s = r.status; } catch { s = 0; }
  linkStatus.set(abs, s); return s;
}

for (const loc of LOCALES) for (const path of PATHS) {
  const url = `${BASE}/${loc}${path}`;
  const ctx = await b.newContext({ viewport: { width: 1366, height: 800 } });
  const page = await ctx.newPage();
  const resp = await go(page, url);
  if (resp.status() >= 400) { flag(url, "(page)", `HTTP ${resp.status()}`); await ctx.close(); continue; }
  const where = `${loc}${path || "/"}`;

  // 1) every link resolves
  const links = await page.$$eval("a[href]", (as) => as.map((a) => ({ href: a.href, text: (a.innerText || a.getAttribute("aria-label") || "").trim(), target: a.target })));
  for (const l of links) {
    checked++;
    if (/^(mailto:|tel:|javascript:)/.test(l.href)) { if (l.href.startsWith("javascript:")) flag(where, l.text, "javascript: link"); continue; }
    if (l.href.endsWith("#") || l.href === url + "#") { flag(where, l.text, "empty '#' link"); continue; }
    const base = l.href.split("#")[0];
    if (new URL(base).origin !== new URL(BASE).origin) { continue; } // external: not fetched
    const s = await checkHref(base);
    if (s === 0 || s >= 400) flag(where, l.text || l.href, `link ${l.href.replace(BASE, "")} → ${s}`);
  }

  // 2) every <button> and button-looking element must DO something when clicked
  const handles = await page.$$("button:not([disabled]), [role=button], [role=tab], summary, [class*=cursor-pointer]");
  for (let i = 0; i < handles.length; i++) {
    const h = handles[i];
    const info = await h.evaluate((e) => ({ text: (e.innerText || e.getAttribute("aria-label") || e.className || "").toString().trim(), visible: !!(e.offsetWidth || e.offsetHeight), type: e.getAttribute("type"), inForm: !!e.closest("form"), tag: e.tagName }));
    if (!info.visible) continue;
    if (info.type === "submit" || (info.tag === "BUTTON" && info.inForm && info.type !== "button")) continue; // form submit: not clicked here
    checked++;
    // fresh page per element so earlier clicks don't change state
    const p2 = await ctx.newPage(); await go(p2, url);
    const all = await p2.$$("button:not([disabled]), [role=button], [role=tab], summary, [class*=cursor-pointer]");
    const el = all[i]; if (!el) { await p2.close(); continue; }
    await p2.evaluate(() => { window.__muts = 0; window.__reqs = 0; new MutationObserver((m) => { window.__muts += m.length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); });
    let reqs = 0; p2.on("request", (r) => { if (!/_next\/static|\.(png|svg|woff2?)$/.test(r.url())) reqs++; });
    const before = p2.url();
    try { await el.scrollIntoViewIfNeeded({ timeout: 2000 }); await el.click({ timeout: 3000, force: false }); } catch (e) { flag(where, info.text, "not clickable: " + String(e.message).split("\n")[0].slice(0, 60)); await p2.close(); continue; }
    await p2.waitForTimeout(600);
    const muts = await p2.evaluate(() => window.__muts).catch(() => 1);
    const changed = p2.url() !== before || muts > 0 || reqs > 0;
    if (!changed) flag(where, info.text, "click has no effect");
    await p2.close();
  }
  await ctx.close();
}
await b.close();
const uniq = [...new Map(problems.map((p) => [p.where + p.what + p.why, p])).values()];
for (const p of uniq) console.log(`PROBLEM  ${p.where.padEnd(34)} "${p.what}"  — ${p.why}`);
console.log(`\n${checked} elements checked, ${uniq.length} problems`);
process.exit(uniq.length ? 1 : 0);
