import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Empty, Panel, Status } from "@/components/AccountBits";
import { getDict } from "@/lib/i18n";
import { isLocale, pick } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";
import { mySubscriptions, myDownloads, myOrders, ownedProducts } from "@/lib/entitlements";
import { fmtDate, fmtMoney } from "@/lib/format";

export default async function Overview({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const u = await getUser(); if (!u) redirect(`/${locale}/login`);
  const [t, owned, orders, subs, dls] = await Promise.all([getDict(locale), ownedProducts(u), myOrders(u), mySubscriptions(u), myDownloads(u)]);
  const name = (tr: any, fb: string) => pick<any>(tr, locale).name ?? fb;
  const active = subs.filter((s) => s.status === "active");
  const o = t.account.overview, L = (p: string) => `/${locale}${p}`;
  return (
    <>
      <div className="card mb-6 p-5">
        <h2 className="text-lg font-bold">{t.account.welcome}, {u.name}</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <div><dt className="text-xs uppercase text-ink-muted">{o.info}</dt><dd dir="ltr" className="text-start font-medium">{u.email}</dd></div>
          <div><dt className="text-xs uppercase text-ink-muted">{t.auth.language}</dt><dd className="font-medium">{u.preferredLanguage.toUpperCase()}</dd></div>
          <div><dt className="text-xs uppercase text-ink-muted">{t.auth.email}</dt><dd className="font-medium">{u.emailVerified ? t.auth.verified : t.account.verifyBanner.split(".")[0]}</dd></div>
        </dl>
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[[o.owned, owned.length, "/account/products"], [o.activeSubs, active.length, "/account/subscriptions"], [o.available, dls.length, "/account/downloads"]].map(([l, n, href]) => (
          <Link key={String(l)} href={L(String(href))} className="card p-5 transition hover:shadow-lg"><p className="text-xs font-semibold uppercase text-ink-muted">{l}</p><p className="mt-1 text-3xl font-extrabold text-navy">{n}</p></Link>
        ))}
      </div>
      <Panel title={o.recent}>
        {orders.length === 0 ? <Empty text={t.account.empty.purchases} /> : (
          <div className="table-wrap"><table><thead><tr><th>{t.account.cols.product}</th><th>{t.account.cols.date}</th><th>{t.account.cols.amount}</th><th>{t.account.cols.status}</th></tr></thead><tbody>
            {orders.slice(0, 5).map((r) => <tr key={r.id}><td>{name(r.ptr, "—")}</td><td>{fmtDate(r.created_at, locale)}</td><td>{fmtMoney(r.amount, r.currency, locale)}</td><td><Status v={r.status} t={t} /></td></tr>)}
          </tbody></table></div>
        )}
      </Panel>
    </>
  );
}
