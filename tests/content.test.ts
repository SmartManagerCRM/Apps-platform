import { test } from "node:test";
import assert from "node:assert/strict";
import { products } from "../db/content/products";
import { applyExtras } from "../db/content/product-extras";
import { pages } from "../db/content/pages";
import { faqs } from "../db/content/faqs";

applyExtras(products);
const LANGS = ["en", "fr", "ar"] as const;

test("every product has all page sections in every language", () => {
  for (const p of products as any[]) for (const l of LANGS) {
    const t = p.translations[l];
    for (const k of ["name", "tagline", "short", "description", "seoTitle", "seoDescription"]) assert.ok(t[k], `${p.slug}/${l} missing ${k}`);
    for (const k of ["features", "benefits", "how", "targets", "tech", "faq"]) assert.ok(t[k]?.length, `${p.slug}/${l} missing ${k}`);
  }
});

test("product sections have the same shape across languages", () => {
  for (const p of products as any[]) for (const k of ["features", "benefits", "how", "targets", "tech", "faq"]) {
    const n = p.translations.en[k].length;
    for (const l of ["fr", "ar"] as const) assert.equal(p.translations[l][k].length, n, `${p.slug}.${k} length differs in ${l}`);
  }
});

test("no placeholder markers remain in any page, product or FAQ", () => {
  const all = JSON.stringify([pages, products, faqs]);
  assert.ok(!/\[CONFIRM|TODO|lorem ipsum|XXX/i.test(all));
  for (const pg of pages as any[]) assert.equal(pg.needs_confirmation, false, `${pg.slug} still flagged`);
});

test("all pages exist with substantial content in every language", () => {
  const slugs = (pages as any[]).map((p) => p.slug).sort();
  assert.deepEqual(slugs, ["about", "cookie-policy", "license-agreement", "privacy", "refund-policy", "subscription-policy", "terms"]);
  for (const pg of pages as any[]) for (const l of LANGS) {
    const t = pg.translations[l];
    assert.ok(t.title && t.seoTitle && t.seoDescription, `${pg.slug}/${l} meta`);
    assert.ok(t.body.length > (pg.kind === "legal" ? 1000 : 400), `${pg.slug}/${l} too short (${t.body.length})`);
    if (pg.kind === "legal") assert.ok((t.body.match(/^## /gm) ?? []).length >= 5, `${pg.slug}/${l} needs >=5 sections`);
  }
});

test("legal pages have the same section count in every language and valid internal links", () => {
  for (const pg of (pages as any[]).filter((p) => p.kind === "legal")) {
    const n = (pg.translations.en.body.match(/^## /gm) ?? []).length;
    for (const l of ["fr", "ar"] as const) assert.equal((pg.translations[l].body.match(/^## /gm) ?? []).length, n, `${pg.slug} sections differ in ${l}`);
    const links = [...pg.translations.en.body.matchAll(/\]\((\/[a-z-]+)\)/g)].map((m) => m[1].slice(1));
    for (const s of links) assert.ok((pages as any[]).some((p) => p.slug === s), `${pg.slug} links to missing page /${s}`);
  }
});

test("contact details are the confirmed ones", () => {
  const body = JSON.stringify(pages);
  assert.ok(body.includes("support@smartmanager.me") && body.includes("+216 27 67 97 97") || body.includes("97 97 67 27 216"));
  assert.ok(!/Millennium Leaders/i.test(body));
});

test("FAQ is complete in every language", () => {
  for (const f of faqs as any[]) for (const l of LANGS) assert.ok(f[l][0] && f[l][1], `faq ${f.topic}/${l}`);
});
