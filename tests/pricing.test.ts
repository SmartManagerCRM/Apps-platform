import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePrice, priceSummary, priceParts, sortPrices, money, labelsFromDict, MODEL_INTERVALS, STANDARD_PLANS, trialText, resolvePricingUrl } from "../src/lib/pricing";
import { answer, type Knowledge } from "../src/lib/assistant";
import en from "../src/lib/i18n/en";
import fr from "../src/lib/i18n/fr";
import ar from "../src/lib/i18n/ar";
import { products as seed } from "../db/content/products";
import { applyExtras } from "../db/content/product-extras";

const L = { en: labelsFromDict(en as any), fr: labelsFromDict(fr as any), ar: labelsFromDict(ar as any) };

test("parsePrice accepts normal amounts and rejects bad input", () => {
  assert.equal(parsePrice(""), null); assert.equal(parsePrice("   "), null);
  assert.equal(parsePrice("19.99"), 19.99); assert.equal(parsePrice("19,99"), 19.99); assert.equal(parsePrice("1,299.50"), 1299.5); assert.equal(parsePrice("1,299"), 1299); assert.equal(parsePrice(" 49 "), 49);
  for (const bad of ["abc", "0", "-5", "12.345", "1e9", "10000001", "NaN", "12$", "--"]) assert.ok(Number.isNaN(parsePrice(bad)), `should reject "${bad}"`);
});

test("each pricing model exposes only its own price fields", () => {
  assert.deepEqual(MODEL_INTERVALS.subscription, ["month", "year"]); assert.deepEqual(MODEL_INTERVALS.one_time, ["one_time"]); assert.deepEqual(MODEL_INTERVALS.lifetime, ["lifetime"]);
  assert.deepEqual(MODEL_INTERVALS.free, []); assert.deepEqual(MODEL_INTERVALS.contact, []);
  assert.equal(new Set(STANDARD_PLANS.map((p) => p.code)).size, 4);
});

test("price summaries per model and language (Arabic keeps Latin digits)", () => {
  const sub = [{ interval: "year" as const, amount: 199, currency: "USD" }, { interval: "month" as const, amount: 19.99, currency: "USD" }];
  assert.equal(priceSummary("subscription", sub, "en", L.en), "$19.99 / month · $199.00 / year");
  assert.equal(priceSummary("subscription", [sub[1]], "en", L.en), "$19.99 / month");
  assert.match(priceSummary("subscription", sub, "fr", L.fr)!, /19,99.*\/ mois|19,99.*mois/); // French decimal comma
  const arText = priceSummary("subscription", sub, "ar", L.ar)!; assert.ok(/19\.99/.test(arText) && !/[٠-٩]/.test(arText), arText);
  assert.equal(priceSummary("one_time", [{ interval: "one_time", amount: 49, currency: "EUR" }], "en", L.en), `€49.00 ${L.en.one_time}`);
  assert.equal(priceSummary("lifetime", [{ interval: "lifetime", amount: 99, currency: "TND" }], "en", L.en)!.includes("99"), true);
  assert.equal(priceSummary("free", [], "en", L.en), L.en.free); assert.equal(priceSummary("contact", [], "fr", L.fr), L.fr.contact);
  assert.equal(priceSummary("subscription", [], "en", L.en), null); assert.equal(priceSummary("subscription", undefined, "en", L.en), null);
});

test("lowest price per interval wins and order is month, year, one-time, lifetime", () => {
  const s = sortPrices([{ interval: "lifetime", amount: 9, currency: "USD" }, { interval: "month", amount: 20, currency: "USD" }, { interval: "month", amount: 15, currency: "USD" }, { interval: "year", amount: 150, currency: "USD" }]);
  assert.deepEqual(s.map((p) => `${p.interval}:${p.amount}`), ["month:15", "year:150", "lifetime:9"]);
  assert.equal(priceParts(s, "en", L.en).length, 3);
});

test("money never throws on an unknown currency code", () => { assert.equal(money(12, "ZZZ", "en").includes("12"), true); assert.doesNotThrow(() => money(5, "", "ar")); });

// ── assistant uses the real prices
applyExtras(seed as any);
const mk = (locale: "en" | "fr" | "ar", priced: Record<string, any[]>): Knowledge => ({
  products: (seed as any[]).map((p) => { const t = p.translations[locale]; return { id: p.slug, slug: p.slug, type: p.product_type, status: "available", pricingModel: priced[p.slug] ? (p.slug.includes("clinic") ? "subscription" : "lifetime") : p.pricing_model, ctaMode: p.cta_mode, externalUrl: p.external_url, icon: p.icon_key, accent: p.accent, featured: false, checkoutProviderId: null, category: null, name: t.name, tagline: t.tagline, short: t.short, description: t.description, features: t.features, benefits: t.benefits, how: t.how ?? [], targets: t.targets, tech: t.tech, faq: t.faq ?? [], downloadCount: 0, prices: priced[p.slug] ?? [] } as any; }),
  faqs: [], contact: { supportEmail: "support@smartmanager.me", businessEmail: "x", phone: "+216 27 67 97 97", location: "Tunisia" },
});
const priced = { "smartmanager-clinic": [{ interval: "month", amount: 29, currency: "USD" }, { interval: "year", amount: 290, currency: "USD" }], "smartmanager-loyalty": [{ interval: "lifetime", amount: 99, currency: "USD" }] };

test("assistant: product price questions return the real price", () => {
  const k = mk("en", priced);
  const r = answer("how much does the clinic cost?", "en", k); assert.match(r.answer, /\$29\.00 \/ month/); assert.match(r.answer, /\$290\.00 \/ year/);
  assert.match(answer("price of SmartManager Loyalty", "en", k).answer, /\$99\.00 lifetime license/);
  assert.match(answer("tell me about SmartManager Clinic", "en", k).answer, /Price: \*\*\$29\.00/);
});
test("assistant: general pricing lists every published price; unpriced products say so honestly", () => {
  const k = mk("en", priced); const r = answer("what are your prices?", "en", k);
  assert.match(r.answer, /Published prices/); assert.match(r.answer, /Clinic.*\$29/); assert.match(r.answer, /Loyalty.*\$99/);
  const none = answer("how much does the AI Ordering Assistant cost?", "en", k); assert.match(none.answer, /price has not been published|Contact us/i); assert.ok(none.links.some((l) => l.href.endsWith("/contact")));
  assert.doesNotMatch(answer("what are your prices?", "en", mk("en", {})).answer, /Published prices/);
});
test("assistant: prices in French and Arabic use their language and local number format", () => {
  assert.match(answer("combien coûte SmartManager Clinic ?", "fr", mk("fr", priced)).answer, /29,00/);
  assert.match(answer("كم سعر SmartManager Loyalty", "ar", mk("ar", priced)).answer, /99\.00/);
});

test("trial text: singular/plural per language (Arabic has dual and 3-10 forms)", () => {
  assert.equal(trialText(7, "en"), "Try it free for 7 days"); assert.equal(trialText(1, "en"), "Try it free for 1 day");
  assert.equal(trialText(14, "fr"), "Essayez-le gratuitement pendant 14 jours"); assert.equal(trialText(1, "fr"), "Essayez-le gratuitement pendant 1 jour");
  assert.equal(trialText(1, "ar"), "جرّبه مجانًا لمدة يوم واحد"); assert.equal(trialText(2, "ar"), "جرّبه مجانًا لمدة يومين");
  assert.equal(trialText(7, "ar"), "جرّبه مجانًا لمدة 7 أيام"); assert.equal(trialText(14, "ar"), "جرّبه مجانًا لمدة 14 يومًا");
});

test("pricing page link: {lang} is replaced, only https is accepted", () => {
  assert.equal(resolvePricingUrl("https://ai-agent.smartmanager.me/{lang}/pricing", "fr"), "https://ai-agent.smartmanager.me/fr/pricing");
  assert.equal(resolvePricingUrl("https://clinic.smartmanager.me/#pricing", "ar"), "https://clinic.smartmanager.me/#pricing");
  assert.equal(resolvePricingUrl("http://example.com/pricing", "en"), null);
  assert.equal(resolvePricingUrl("javascript:alert(1)", "en"), null);
  assert.equal(resolvePricingUrl(null, "en"), null); assert.equal(resolvePricingUrl("", "en"), null);
});
