import { notFound, redirect } from "next/navigation";
import { Empty, Status } from "@/components/AccountBits";
import { getDict } from "@/lib/i18n";
import { isLocale, pick } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";
import { myOrders } from "@/lib/entitlements";
import { fmtDate, fmtMoney } from "@/lib/format";

export default async function Purchases({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const u = await getUser(); if (!u) redirect(`/${locale}/login`);
  const [t, rows] = await Promise.all([getDict(locale), myOrders(u)]);
  const c = t.account.cols;
  if (!rows.length) return <Empty text={t.account.empty.purchases} />;
  return (
    <div className="table-wrap"><table><thead><tr><th>{c.product}</th><th>{c.reference}</th><th>{c.date}</th><th>{c.amount}</th><th>{c.status}</th><th>{c.receipt}</th></tr></thead><tbody>
      {rows.map((r) => (
        <tr key={r.id}><td className="font-medium">{pick<any>(r.ptr, locale).name ?? "—"}</td><td dir="ltr" className="text-start font-mono text-xs">{r.provider_order_ref ?? r.id.slice(0, 8)}</td><td>{fmtDate(r.created_at, locale)}</td><td>{fmtMoney(r.amount, r.currency, locale)}</td><td><Status v={r.status} t={t} /></td>
          <td>{r.receipt_url && /^https:\/\//.test(r.receipt_url) ? <a className="text-brand underline" href={r.receipt_url} target="_blank" rel="noopener noreferrer">{c.receipt}</a> : "—"}</td></tr>
      ))}</tbody></table></div>
  );
}
