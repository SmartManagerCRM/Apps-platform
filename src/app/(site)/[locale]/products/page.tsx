import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CatalogClient from "@/components/CatalogClient";
import ProductCard from "@/components/ProductCard";
import { PageHero } from "@/components/Section";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { listCategories, listProducts } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";
import { sql } from "@/lib/db";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return buildMetadata({ locale, path: "/products", title: `${t.catalog.title} | SmartManager`, description: t.catalog.subtitle });
}

export default async function Products({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, products, cats] = await Promise.all([getDict(locale), listProducts(locale), listCategories(locale)]);
  const checkoutIds = new Set((await sql`SELECT DISTINCT pl.product_id FROM pricing_plans pl JOIN payment_providers pr ON pr.id = pl.provider_id
    WHERE pl.published AND pr.enabled AND pl.checkout_url IS NOT NULL`).map((r) => r.product_id as string));

  const items = products.map((p) => ({
    id: p.id, category: p.category?.slug ?? "", type: p.type, status: p.status, pricing: p.pricingModel,
    text: [p.name, p.tagline, p.short, p.features.join(" "), p.category?.name].join(" ").toLowerCase(),
    node: <ProductCard p={p} t={t} locale={locale} hasCheckout={checkoutIds.has(p.id)} />,
  }));
  const uniq = (xs: string[]) => [...new Set(xs)];
  const facets = {
    category: cats.map((c) => ({ value: c.slug, label: c.name })),
    type: uniq(products.map((p) => p.type)).map((v) => ({ value: v, label: (t.catalog.types as Record<string, string>)[v] ?? v })),
    status: uniq(products.map((p) => p.status)).map((v) => ({ value: v, label: (t.catalog.availability as Record<string, string>)[v] ?? v })),
    pricing: uniq(products.map((p) => p.pricingModel)).map((v) => ({ value: v, label: (t.catalog.models as Record<string, string>)[v] ?? v })),
  };
  const labels = { search: t.catalog.searchPlaceholder, category: t.catalog.category, type: t.catalog.type, status: t.catalog.status, pricing: t.catalog.pricing, all: t.common.all, clear: t.catalog.clear, noResults: t.catalog.noResults, results: t.catalog.results, resultsOne: t.catalog.resultsOne };

  return (
    <>
      <PageHero eyebrow={t.catalog.eyebrow} title={t.catalog.title} text={t.catalog.subtitle} />
      <section className="container-x py-12 sm:py-16"><CatalogClient items={items} facets={facets} labels={labels} /></section>
    </>
  );
}
