import type { Locale } from "./i18n/config";

/** Price helpers shared by the admin, the public site and the assistant. Prices are display values; the payment provider charges its own. */
export type Interval = "month" | "year" | "one_time" | "lifetime";
export type Price = { interval: Interval; amount: number; currency: string };
export type PriceLabels = { month: string; year: string; one_time: string; lifetime: string; free: string; contact: string };
export type PricingModel = "subscription" | "one_time" | "lifetime" | "free" | "contact";

export const INTERVAL_ORDER: Interval[] = ["month", "year", "one_time", "lifetime"];

/** Standard plans managed from the product form (other plans are managed in Admin → Pricing and are never touched). */
export const STANDARD_PLANS: { code: string; interval: Interval; field: string; sort: number; names: Record<Locale, string> }[] = [
  { code: "monthly", interval: "month", field: "price_monthly", sort: 10, names: { en: "Monthly", fr: "Mensuel", ar: "شهري" } },
  { code: "annual", interval: "year", field: "price_annual", sort: 20, names: { en: "Annual", fr: "Annuel", ar: "سنوي" } },
  { code: "one-time", interval: "one_time", field: "price_one_time", sort: 30, names: { en: "One-time purchase", fr: "Achat unique", ar: "شراء لمرة واحدة" } },
  { code: "lifetime", interval: "lifetime", field: "price_lifetime", sort: 40, names: { en: "Lifetime license", fr: "Licence à vie", ar: "ترخيص مدى الحياة" } },
];

/** Which price fields apply to which pricing model. */
export const MODEL_INTERVALS: Record<PricingModel, Interval[]> = {
  subscription: ["month", "year"], one_time: ["one_time"], lifetime: ["lifetime"], free: [], contact: [],
};

export const MAX_PRICE = 10_000_000;

/** Currency formatting that never throws (an unknown ISO code falls back to "12.00 XYZ"). Arabic uses Latin digits like the rest of the site. */
export function money(amount: number, currency: string, locale: Locale): string {
  const loc = locale === "ar" ? "ar-u-nu-latn" : locale;
  try { return new Intl.NumberFormat(loc, { style: "currency", currency: currency || "USD" }).format(amount); }
  catch { return `${amount.toFixed(2)} ${currency}`; }
}

export function sortPrices(prices: Price[]): Price[] {
  const byInterval = new Map<Interval, Price>();
  for (const p of prices) { const cur = byInterval.get(p.interval); if (!cur || p.amount < cur.amount) byInterval.set(p.interval, p); } // lowest per interval
  return INTERVAL_ORDER.flatMap((i) => (byInterval.has(i) ? [byInterval.get(i)!] : []));
}

/** "€19.99 / month", "$99 lifetime license"… one entry per interval. */
export function priceParts(prices: Price[], locale: Locale, labels: PriceLabels): string[] {
  return sortPrices(prices).map((p) => `${money(p.amount, p.currency, locale)} ${labels[p.interval]}`);
}

/** One-line price summary for a product, or null when nothing should be shown beyond the model name. */
export function priceSummary(model: string, prices: Price[] | undefined, locale: Locale, labels: PriceLabels): string | null {
  if (model === "free") return labels.free;
  if (model === "contact") return labels.contact;
  const parts = priceParts(prices ?? [], locale, labels);
  return parts.length ? parts.join(" · ") : null;
}

export function labelsFromDict(t: { product: { perMonth: string; perYear: string; oneTime: string; lifetime: string }; catalog: { models: Record<string, string> } }): PriceLabels {
  return { month: t.product.perMonth, year: t.product.perYear, one_time: t.product.oneTime, lifetime: t.product.lifetime, free: t.catalog.models.free, contact: t.catalog.models.contact };
}

/** Parse a price typed by an admin ("19.99", "1,299.50"). Returns null for empty, NaN for invalid. */
export function parsePrice(raw: string): number | null {
  const s = raw.trim().replace(/\s/g, "");
  if (s === "") return null;
  const n = Number(s.replace(/,(?=\d{3}(\D|$))/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0 || n > MAX_PRICE || Math.round(n * 100) / 100 !== n) return NaN;
  return n;
}

/** "Try it free for 7 days" in each language, with the right plural/dual forms. */
export function trialText(days: number, locale: Locale): string {
  const n = Math.round(days);
  if (locale === "fr") return `Essayez-le gratuitement pendant ${n} ${n === 1 ? "jour" : "jours"}`;
  if (locale === "ar") {
    const d = n === 1 ? "يوم واحد" : n === 2 ? "يومين" : n >= 3 && n <= 10 ? `${n} أيام` : `${n} يومًا`;
    return `جرّبه مجانًا لمدة ${d}`;
  }
  return `Try it free for ${n} ${n === 1 ? "day" : "days"}`;
}

/** The pricing page of an independent product website: https only; {lang} becomes the visitor's language. */
export function resolvePricingUrl(url: string | null | undefined, locale: Locale): string | null {
  if (!url) return null;
  const u = url.replace(/\{lang\}/g, locale);
  return /^https:\/\/[^\s]+$/i.test(u) ? u : null;
}
