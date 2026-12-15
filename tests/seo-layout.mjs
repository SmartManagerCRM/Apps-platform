// Mobile overflow (all locales) + SEO/hreflang/JSON-LD/headers + internal link crawl. Run: BASE=... node tests/seo-layout.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log(`FAIL  ${m}`); };
const paths = ["", "/products", "/products/smartmanager-ai-agent", "/ai-solutions", "/saas-solutions", "/applications", "/about", "/contact", "/faq", "/terms", "/privacy", "/refund-policy", "/subscription-policy", "/cookie-policy", "/license-agreement", "/login", "/register"];
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 800 } }); const p = await ctx.newPage();
const seen = new Set(), bad = [];
for (const l of ["en", "fr", "ar"]) for (const s of paths) {
  const r = await p.goto(`${BASE}/${l}${s}`, { waitUntil: "networkidle" });
  ok(r.status() === 200, `${l}${s} 200`);
  const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(o <= 1, `no horizontal overflow ${l}${s} (+${o}px)`);
  const m = await p.evaluate(() => ({ title: document.title, desc: document.querySelector('meta[name=description]')?.content, canon: document.querySelector('link[rel=canonical]')?.href, alts: [...document.querySelectorAll('link[rel=alternate]')].map((a) => a.hreflang), og: document.querySelector('meta[property="og:title"]')?.content, h1: document.querySelectorAll("h1").length, dir: document.documentElement.dir, lang: document.documentElement.lang, noname: [...document.querySelectorAll("img:not([alt])")].length, links: [...document.querySelectorAll("a[href^='/']")].map((a) => a.getAttribute("href")) }));
  ok(!!m.title && !!m.desc && !!m.canon && !!m.og, `meta present ${l}${s}`);
  ok(["en", "fr", "ar", "x-default"].every((x) => m.alts.includes(x)), `hreflang set ${l}${s}`);
  ok(m.h1 === 1, `exactly one h1 ${l}${s} (${m.h1})`);
  ok(m.lang === l && m.dir === (l === "ar" ? "rtl" : "ltr"), `lang/dir ${l}${s}`);
  ok(m.noname === 0, `all images have alt ${l}${s}`);
  m.links.forEach((h) => seen.add(h.split("#")[0].split("?")[0]));
}
const h = await fetch(`${BASE}/en`); const hd = h.headers;
for (const k of ["content-security-policy", "x-content-type-options", "referrer-policy", "strict-transport-security", "permissions-policy"]) ok(!!hd.get(k), `header ${k}`);
ok(/frame-ancestors 'none'|x-frame-options/i.test((hd.get("content-security-policy") ?? "") + (hd.get("x-frame-options") ?? "")), "clickjacking protection");
ok(!hd.get("x-powered-by"), "x-powered-by removed");
const jl = await (await fetch(`${BASE}/en/products/smartmanager-ai-agent`)).text(); ok(/"@type":"SoftwareApplication"/.test(jl) && /"@type":"BreadcrumbList"/.test(jl), "product JSON-LD (SoftwareApplication+Breadcrumb)");
ok(/"@type":"Organization"/.test(await (await fetch(`${BASE}/en`)).text()), "Organization JSON-LD on home");
ok(/FAQPage/.test(await (await fetch(`${BASE}/en/faq`)).text()), "FAQPage JSON-LD");
const sm = await (await fetch(`${BASE}/sitemap.xml`)).text(); ok(sm.includes("/ar/products/smartmanager-ai-agent") && sm.includes("hreflang") || sm.includes("xhtml:link"), "sitemap lists localized product URLs with alternates");
ok(!/Millennium Leaders/i.test(jl + sm + await (await fetch(`${BASE}/en`)).text()), "no 'Millennium Leaders' attribution");
for (const href of seen) { if (/^\/(_next|media|api)/.test(href)) continue; const r = await fetch(BASE + href, { redirect: "manual" }); if (r.status >= 400) bad.push(`${href} ${r.status}`); }
ok(bad.length === 0, `internal links all resolve (${seen.size} checked; broken: ${bad.join(", ") || "none"})`);
await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
