import { notFound, redirect } from "next/navigation";
import { Empty, Status } from "@/components/AccountBits";
import { getDict } from "@/lib/i18n";
import { isLocale, pick } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";
import { mySubscriptions } from "@/lib/entitlements";
import { fmtDate } from "@/lib/format";

export default async function Subscriptions({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const u = await getUser(); if (!u) redirect(`/${locale}/login`);
  const [t, rows] = await Promise.all([getDict(locale), mySubscriptions(u)]);
  const c = t.account.cols;
  if (!rows.length) return <Empty text={t.account.empty.subscriptions} />;
  return (
    <>
      <div className="table-wrap"><table><thead><tr><th>{c.product}</th><th>{c.plan}</th><th>{c.status}</th><th>{c.renewal}</th><th>{c.cancelNote}</th><th /></tr></thead><tbody>
        {rows.map((r) => (
          <tr key={r.id}><td className="font-medium">{pick<any>(r.ptr, locale).name ?? "—"}</td><td>{pick<any>(r.pltr, locale).name ?? "—"}</td><td><Status v={r.status} t={t} /></td><td>{fmtDate(r.current_period_end, locale)}</td>
            <td className="text-xs text-ink-muted">{r.cancel_at_period_end ? t.account.cancelsAtEnd : t.account.autoRenews}</td>
            <td className="text-end">{r.manage_url && /^https:\/\//.test(r.manage_url) ? <a className="btn-outline btn-sm" href={r.manage_url} target="_blank" rel="noopener noreferrer">{c.manage}</a> : null}</td></tr>
        ))}</tbody></table></div>
      <p className="mt-3 text-xs text-ink-muted">{t.account.cancelHelp}</p>
    </>
  );
}
