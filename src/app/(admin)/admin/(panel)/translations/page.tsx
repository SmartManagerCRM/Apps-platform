import Link from "next/link";
import { Flash, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { baseDicts, flatten } from "@/lib/i18n";
import { isLocale, locales, type Locale } from "@/lib/i18n/config";
import { saveUiStrings } from "@/app/actions/admin";

export default async function Translations({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requireStaff("languages");
  const sp = await searchParams;
  const tab = sp.tab === "content" ? "content" : "ui";
  const locale: Locale = isLocale(sp.locale) ? sp.locale : "fr";

  if (tab === "content") {
    const [products, pages, faqs] = await Promise.all([sql`SELECT id, slug, translations FROM products ORDER BY sort`, sql`SELECT id, slug, kind, translations FROM pages ORDER BY slug`, sql`SELECT id, topic, translations FROM faqs ORDER BY sort`]);
    const has = (tr: any, l: string, keys: string[]) => keys.every((k) => { const v = tr?.[l]?.[k]; return Array.isArray(v) ? v.length : !!v; });
    const rows = [
      ...products.map((p) => ({ type: "Product", name: p.slug, tr: p.translations, keys: ["name", "short", "description"], href: `/admin/r/products/${p.id}` })),
      ...pages.map((p) => ({ type: p.kind === "legal" ? "Legal" : "Page", name: p.slug, tr: p.translations, keys: ["title", "body"], href: `/admin/r/${p.kind === "legal" ? "legal" : "pages"}/${p.id}` })),
      ...faqs.map((f) => ({ type: "FAQ", name: f.translations?.en?.q ?? f.topic, tr: f.translations, keys: ["q", "a"], href: `/admin/r/faqs/${f.id}` })),
    ];
    return (
      <>
        <PageTitle title="Content translations" sub="Completeness of product, page and FAQ translations. Missing translations fall back to English on the website." />
        <Tabs tab={tab} />
        <div className="table-wrap"><table><thead><tr><th>Type</th><th>Item</th>{locales.map((l) => <th key={l}>{l.toUpperCase()}</th>)}<th /></tr></thead><tbody>
          {rows.map((r) => <tr key={r.href}><td>{r.type}</td><td className="max-w-xs truncate font-medium">{r.name}</td>{locales.map((l) => <td key={l}><span className={`chip ${has(r.tr, l, r.keys) ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{has(r.tr, l, r.keys) ? "complete" : "incomplete"}</span></td>)}<td className="text-end"><Link href={r.href} className="font-semibold text-brand">Edit</Link></td></tr>)}
        </tbody></table></div>
      </>
    );
  }

  const base = flatten(baseDicts[locale]), en = flatten(baseDicts.en);
  const ov = Object.fromEntries((await sql`SELECT key, value FROM ui_overrides WHERE locale = ${locale}`).map((r) => [r.key, r.value as string]));
  const sections = [...new Set(Object.keys(en).map((k) => k.split(".")[0]))];
  const section = sections.includes(sp.section ?? "") ? sp.section! : "home";
  const keys = Object.keys(en).filter((k) => k.startsWith(section + "."));
  void u;
  return (
    <>
      <PageTitle title="Languages & interface text" sub="Override any interface string per language. Clearing a field (or restoring the original text) removes the override. Changes appear within about 30 seconds." />
      <Tabs tab={tab} />
      <Flash sp={sp} />
      <div className="mb-4 flex flex-wrap gap-2">{locales.map((l) => <Link key={l} href={`/admin/translations?locale=${l}&section=${section}`} className={`chip ${l === locale ? "bg-brand text-white" : "bg-white ring-1 ring-slate-200"}`}>{l.toUpperCase()}</Link>)}</div>
      <div className="mb-4 flex flex-wrap gap-1.5 text-xs">{sections.map((s) => <Link key={s} href={`/admin/translations?locale=${locale}&section=${s}`} className={`chip ${s === section ? "bg-navy text-white" : "bg-white ring-1 ring-slate-200"}`}>{s}</Link>)}</div>
      <form action={saveUiStrings.bind(null, locale, section)} className="space-y-3">
        {keys.map((k) => (
          <div key={k} className="card p-4"><label htmlFor={k} className="mb-1 block font-mono text-xs text-ink-muted" dir="ltr">{k}</label>
            {locale !== "en" && <p className="mb-2 text-xs text-ink-muted" dir="ltr">EN: {en[k]}</p>}
            <textarea id={k} name={`k:${k}`} rows={en[k].length > 90 ? 3 : 1} defaultValue={ov[k] ?? base[k]} dir={locale === "ar" ? "rtl" : "ltr"} className="input" /></div>
        ))}
        <button className="btn-primary">Save “{section}” ({locale})</button>
      </form>
    </>
  );
}
const Tabs = ({ tab }: { tab: string }) => <div className="mb-5 flex gap-2 text-sm"><Link href="/admin/translations" className={`chip ${tab === "ui" ? "bg-brand text-white" : "bg-white ring-1 ring-slate-200"}`}>Interface text</Link><Link href="/admin/translations?tab=content" className={`chip ${tab === "content" ? "bg-brand text-white" : "bg-white ring-1 ring-slate-200"}`}>Content completeness</Link></div>;
