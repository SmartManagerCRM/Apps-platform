import { notFound, redirect } from "next/navigation";
import { Empty } from "@/components/AccountBits";
import { ProductIcon } from "@/components/ProductCard";
import { getDict } from "@/lib/i18n";
import { isLocale, pick } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";
import { ownedProducts } from "@/lib/entitlements";
import { fmtDate } from "@/lib/format";

export default async function MyProducts({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const u = await getUser(); if (!u) redirect(`/${locale}/login`);
  const [t, rows] = await Promise.all([getDict(locale), ownedProducts(u)]);
  if (!rows.length) return <Empty text={t.account.empty.products} />;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {rows.map((r) => {
        const tr = pick<any>(r.translations, locale);
        const href = r.access_url || r.external_url;
        return (
          <article key={r.id} className="card p-5">
            <div className="flex items-center gap-3"><ProductIcon p={{ icon: r.icon_key, accent: r.accent }} size="h-11 w-11" /><h2 className="font-bold">{tr.name}</h2></div>
            <p className="mt-3 text-sm text-ink-muted">{tr.short}</p>
            <p className="mt-3 text-xs text-ink-muted"><span className="font-semibold">{t.account.cols.validity}:</span> {r.valid_until ? fmtDate(r.valid_until, locale) : t.account.noExpiry}</p>
            {href && <a href={href} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm mt-4">{t.account.openProduct}</a>}
          </article>
        );
      })}
    </div>
  );
}
