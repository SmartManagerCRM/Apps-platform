import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, type Knowledge } from "../src/lib/assistant";
import { products as seed } from "../db/content/products";
import { applyExtras } from "../db/content/product-extras";
import { faqs as seedFaqs } from "../db/content/faqs";

applyExtras(seed as any);
const mk = (locale: "en" | "fr" | "ar"): Knowledge => ({
  products: (seed as any[]).map((p) => { const t = p.translations[locale]; return { id: p.slug, slug: p.slug, type: p.product_type, status: p.status, pricingModel: p.pricing_model, ctaMode: p.cta_mode, externalUrl: p.external_url, icon: p.icon_key, accent: p.accent, featured: !!p.featured, checkoutProviderId: null, category: null, name: t.name, tagline: t.tagline, short: t.short, description: t.description, features: t.features, benefits: t.benefits, how: t.how ?? [], targets: t.targets, tech: t.tech, faq: t.faq ?? [] } as any; }),
  faqs: (seedFaqs as any[]).map((f) => ({ q: f[locale][0], a: f[locale][1], topic: f.topic })),
  contact: { supportEmail: "support@smartmanager.me", businessEmail: "contact@millenniumtco.com", phone: "+216 27 67 97 97", location: "Tunisia" },
});
const K = { en: mk("en"), fr: mk("fr"), ar: mk("ar") };
const a = (q: string, l: "en" | "fr" | "ar" = "en", i?: any) => answer(q, l, K[l], i);

test("each product is found by its name and reports its real status", () => {
  for (const [q, name, avail] of [["tell me about the AI Agent", "AI Agent", true], ["what is SmartManager Clinic", "Clinic", true], ["what is SmartManager Installments", "Installments", true], ["tell me about SmartManager Loyalty", "Loyalty", false], ["AI Ordering Assistant", "Ordering", false]] as const) {
    const r = a(q); assert.match(r.answer, new RegExp(name), q);
    assert.equal(/available now/i.test(r.answer), avail, `${q}: availability wording`);
    assert.ok(r.links.length >= 1, q);
  }
});

test("'install' as a word is a download question, 'installments' is the product (regression)", () => {
  assert.match(a("what is SmartManager Installments").answer, /Installments/);
  assert.match(a("how do I install it?").answer, /Downloads are listed/);
  assert.match(a("where can I download the software").answer, /Downloads are listed/);
});

test("intents in English, French and Arabic", () => {
  assert.match(a("how do I reach support?").answer, /support@smartmanager\.me/);
  assert.match(a("comment vous contacter ?", "fr").answer, /support@smartmanager\.me/);
  assert.match(a("كيف أتواصل معكم؟", "ar").answer, /support@smartmanager\.me/);
  assert.match(a("Order Now", "en", "order").answer, /AI Agent/);
  assert.match(a("Commander", "fr", "order").answer, /AI Agent/);
  assert.match(a("اطلب الآن", "ar", "order").answer, /AI Agent/);
  assert.match(a("can I get a refund?").answer, /refund/i);
  assert.match(a("combien ça coûte ?", "fr").answer, /prix|tarif/i);
  assert.match(a("hello").answer, /Hello/);
});

test("unknown questions get an honest fallback, never an invented answer", () => {
  const r = a("zzqx blorptastic");
  assert.match(r.answer, /couldn.t find/i); assert.ok(r.links.some((l) => l.href.endsWith("/contact")));
});

test("links are localized and never point to another language", () => {
  for (const l of ["en", "fr", "ar"] as const) for (const q of ["contact", "products", "refund", "clinic"]) for (const x of a(q, l).links) if (!x.external) assert.ok(x.href.startsWith(`/${l}/`), `${l}:${q}:${x.href}`);
});

test("the answer never claims 'coming soon' for an available product or the reverse", () => {
  for (const p of (seed as any[])) { const r = a(`tell me about ${p.translations.en.name}`); if (p.status === "available") assert.ok(!/coming soon/i.test(r.answer), p.slug); else assert.ok(/coming soon/i.test(r.answer), p.slug); }
});
