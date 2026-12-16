import { sql, Row } from "./db";
import { pick, type Locale } from "./i18n/config";
import type { Price } from "./pricing";

export type ProductView = {
  id: string; slug: string; type: string; status: string; pricingModel: string; ctaMode: string;
  externalUrl: string | null; trialDays: number | null; pricingUrl: string | null; icon: string; accent: string; featured: boolean; checkoutProviderId: string | null;
  category: { slug: string; name: string } | null;
  name: string; tagline: string; short: string; description: string;
  features: string[]; benefits: string[]; how: { title: string; text: string }[]; targets: string[]; tech: string[];
  faq: { q: string; a: string }[]; seoTitle?: string; seoDescription?: string;
  /** number of published downloads (Downloads module) that have at least one published version */
  downloadCount: number;
  /** published plans that have a price, for display (lowest per interval is chosen by the display helpers) */
  prices: Price[];
};
export type PlanView = {
  id: string; code: string; interval: "month" | "year" | "one_time" | "lifetime"; price: number | null; currency: string;
  checkoutUrl: string | null; providerEnabled: boolean; name: string; description: string; features: string[];
};

const arr = (v: any) => (Array.isArray(v) ? v : []);

function toProduct(r: Row, locale: Locale): ProductView {
  const t = pick<any>(r.translations, locale);
  return {
    id: r.id, slug: r.slug, type: r.product_type, status: r.status, pricingModel: r.pricing_model, ctaMode: r.cta_mode,
    externalUrl: r.external_url, trialDays: r.trial_days == null ? null : Number(r.trial_days), pricingUrl: r.pricing_url ?? null, icon: r.icon_key, accent: r.accent, featured: r.featured, checkoutProviderId: r.checkout_provider_id,
    category: r.cat_slug ? { slug: r.cat_slug, name: pick<any>(r.cat_tr, locale).name ?? r.cat_slug } : null,
    name: t.name ?? r.slug, tagline: t.tagline ?? "", short: t.short ?? "", description: t.description ?? "",
    features: arr(t.features), benefits: arr(t.benefits), how: arr(t.how), targets: arr(t.targets), tech: arr(t.tech), faq: arr(t.faq),
    seoTitle: t.seoTitle, seoDescription: t.seoDescription, downloadCount: Number(r.download_count ?? 0),
    prices: (Array.isArray(r.prices) ? r.prices : []).map((x: any) => ({ interval: x.i, amount: Number(x.a), currency: x.c })),
  };
}

const productSelect = sql`SELECT p.*, c.slug AS cat_slug, c.translations AS cat_tr, (SELECT count(*)::int FROM downloads d WHERE d.product_id = p.id AND d.published AND EXISTS (SELECT 1 FROM download_versions v WHERE v.download_id = d.id AND v.published)) AS download_count, (SELECT coalesce(json_agg(json_build_object('i', pl.billing_interval, 'a', pl.price_amount, 'c', pl.currency) ORDER BY pl.sort, pl.code), '[]'::json) FROM pricing_plans pl WHERE pl.product_id = p.id AND pl.published AND pl.price_amount IS NOT NULL) AS prices
  FROM products p LEFT JOIN categories c ON c.id = p.category_id`;

export async function listProducts(locale: Locale): Promise<ProductView[]> {
  const rows = await sql<Row[]>`SELECT p.*, c.slug AS cat_slug, c.translations AS cat_tr, (SELECT count(*)::int FROM downloads d WHERE d.product_id = p.id AND d.published AND EXISTS (SELECT 1 FROM download_versions v WHERE v.download_id = d.id AND v.published)) AS download_count, (SELECT coalesce(json_agg(json_build_object('i', pl.billing_interval, 'a', pl.price_amount, 'c', pl.currency) ORDER BY pl.sort, pl.code), '[]'::json) FROM pricing_plans pl WHERE pl.product_id = p.id AND pl.published AND pl.price_amount IS NOT NULL) AS prices
    FROM products p LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.published ORDER BY p.sort, p.created_at`;
  return rows.map((r) => toProduct(r, locale));
}
void productSelect;

export async function getProduct(slug: string, locale: Locale): Promise<ProductView | null> {
  const [r] = await sql<Row[]>`SELECT p.*, c.slug AS cat_slug, c.translations AS cat_tr, (SELECT count(*)::int FROM downloads d WHERE d.product_id = p.id AND d.published AND EXISTS (SELECT 1 FROM download_versions v WHERE v.download_id = d.id AND v.published)) AS download_count, (SELECT coalesce(json_agg(json_build_object('i', pl.billing_interval, 'a', pl.price_amount, 'c', pl.currency) ORDER BY pl.sort, pl.code), '[]'::json) FROM pricing_plans pl WHERE pl.product_id = p.id AND pl.published AND pl.price_amount IS NOT NULL) AS prices
    FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.slug = ${slug} AND p.published`;
  return r ? toProduct(r, locale) : null;
}

export async function listCategories(locale: Locale) {
  const rows = await sql<Row[]>`SELECT slug, translations FROM categories ORDER BY sort`;
  return rows.map((r) => ({ slug: r.slug as string, name: (pick<any>(r.translations, locale).name ?? r.slug) as string }));
}

export async function getPlans(productId: string, locale: Locale): Promise<PlanView[]> {
  const rows = await sql<Row[]>`SELECT pl.*, pr.enabled AS provider_enabled FROM pricing_plans pl
    LEFT JOIN payment_providers pr ON pr.id = pl.provider_id
    WHERE pl.product_id = ${productId} AND pl.published ORDER BY pl.sort, pl.code`.catch((e) => { console.error("[content] getPlans failed", e); return [] as Row[]; });
  return rows.map((r) => {
    const t = pick<any>(r.translations, locale);
    return { id: r.id, code: r.code, interval: r.billing_interval, price: r.price_amount == null ? null : Number(r.price_amount), currency: r.currency,
      checkoutUrl: r.checkout_url, providerEnabled: !!r.provider_enabled, name: t.name ?? r.code, description: t.description ?? "", features: arr(t.features) };
  });
}

export async function getMedia(productId: string, locale: Locale) {
  const rows = await sql<Row[]>`SELECT id, kind, url, alt FROM product_media WHERE product_id = ${productId} ORDER BY sort, id`;
  return rows.map((r) => ({ id: r.id as string, kind: r.kind as string, url: r.url as string, alt: (pick<any>(r.alt, locale) as any)?.text ?? "" }));
}

export async function getPage(slug: string, locale: Locale) {
  const [r] = await sql<Row[]>`SELECT * FROM pages WHERE slug = ${slug} AND published`;
  if (!r) return null;
  const t = pick<any>(r.translations, locale);
  return { slug: r.slug as string, kind: r.kind as string, needsConfirmation: r.needs_confirmation as boolean, title: t.title as string, body: (t.body ?? "") as string,
    seoTitle: t.seoTitle as string | undefined, seoDescription: t.seoDescription as string | undefined, updatedAt: r.updated_at as Date };
}
export async function listLegalSlugs(): Promise<string[]> {
  return (await sql`SELECT slug FROM pages WHERE kind = 'legal' AND published ORDER BY slug`).map((r) => r.slug);
}

export async function listFaqs(locale: Locale) {
  const rows = await sql<Row[]>`SELECT * FROM faqs WHERE published ORDER BY sort, id`;
  return rows.map((r) => { const t = pick<any>(r.translations, locale); return { id: r.id as string, topic: r.topic as string, q: (t.q ?? "") as string, a: (t.a ?? "") as string }; }).filter((f) => f.q);
}

export type ContactInfo = { supportEmail: string; businessEmail: string; phone: string; location: string };
export async function getContact(): Promise<ContactInfo> {
  const [r] = await sql`SELECT value FROM settings WHERE key = 'contact'`.catch(() => []);
  return { supportEmail: "support@smartmanager.me", businessEmail: "contact@millenniumtco.com", phone: "+216 27 67 97 97", location: "Tunisia", ...(r?.value ?? {}) };
}
