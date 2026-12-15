import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { locales } from "@/lib/i18n/config";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const statics = ["", "/products", "/ai-solutions", "/saas-solutions", "/applications", "/about", "/contact", "/faq"];
  const [prods, pages] = await Promise.all([
    sql`SELECT slug, updated_at FROM products WHERE published`.catch(() => []),
    sql`SELECT slug, updated_at FROM pages WHERE published AND kind <> 'about'`.catch(() => []),
  ]);
  const paths = [...statics.map((p) => ({ p, d: new Date() })), ...prods.map((r) => ({ p: `/products/${r.slug}`, d: new Date(r.updated_at) })), ...pages.map((r) => ({ p: `/${r.slug}`, d: new Date(r.updated_at) }))];
  return paths.flatMap(({ p, d }) => locales.map((l) => ({
    url: `${env.siteUrl}/${l}${p}`, lastModified: d, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7,
    alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${env.siteUrl}/${x}${p}`])) },
  })));
}
