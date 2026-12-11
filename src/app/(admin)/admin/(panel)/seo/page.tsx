import Link from "next/link";
import { PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { locales } from "@/lib/i18n/config";
import { env } from "@/lib/env";

export default async function Seo() {
  await requireStaff("seo");
  const [products, pages] = await Promise.all([
    sql`SELECT id, slug, translations FROM products WHERE published ORDER BY sort`, sql`SELECT id, slug, kind, translations FROM pages WHERE published ORDER BY slug`,
  ]);
  const cell = (tr: any, l: string) => {
    const t = tr?.[l] ?? {};
    const ok = t.seoTitle && t.seoDescription;
    return <td key={l}><span className={`chip ${ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{ok ? "complete" : t.seoTitle || t.seoDescription ? "partial" : "missing"}</span></td>;
  };
  const rows = [...products.map((p) => ({ k: "Product", name: p.slug, tr: p.translations, href: `/admin/r/products/${p.id}` })), ...pages.map((p) => ({ k: p.kind === "legal" ? "Legal" : "Page", name: p.slug, tr: p.translations, href: `/admin/r/${p.kind === "legal" ? "legal" : "pages"}/${p.id}` }))];
  return (
    <>
      <PageTitle title="SEO" sub="Localised titles and descriptions are edited on each product and page (SEO fields in every language). Canonical URLs, hreflang, Open Graph, structured data, sitemap.xml and robots.txt are generated automatically." />
      <div className="mb-6 flex flex-wrap gap-3 text-sm"><a className="btn-outline btn-sm" href="/sitemap.xml" target="_blank">sitemap.xml</a><a className="btn-outline btn-sm" href="/robots.txt" target="_blank">robots.txt</a><span className="chip bg-slate-100">Site URL: {env.siteUrl}</span><span className="chip bg-slate-100">Environment: {env.appEnv}{env.appEnv !== "production" && " (noindex)"}</span></div>
      <div className="table-wrap"><table><thead><tr><th>Type</th><th>Item</th>{locales.map((l) => <th key={l}>{l.toUpperCase()}</th>)}<th /></tr></thead><tbody>
        {rows.map((r) => <tr key={r.href}><td>{r.k}</td><td className="font-medium">{r.name}</td>{locales.map((l) => cell(r.tr, l))}<td className="text-end"><Link href={r.href} className="font-semibold text-brand">Edit</Link></td></tr>)}
      </tbody></table></div>
    </>
  );
}
