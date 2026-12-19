import Link from "next/link";
import { PageTitle } from "@/components/admin/AdminUI";
import { errText, GROUP_BY, loadAnalytics, loadCatalog, loadPromotions } from "@/lib/promotions";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";
const money = (m: number, c: string | null) => `${(m / 100).toFixed(2)} ${c ?? ""}`.trim();
const day = (v: string | undefined, end = false) => (v ? String(Date.parse(v + (end ? "T23:59:59Z" : "T00:00:00Z"))) : "");

export default async function PromotionAnalytics({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("promotions");
  const sp = await searchParams;
  const q = { promotionId: sp.promotionId ?? "", productId: sp.productId ?? "", country: (sp.country ?? "").toUpperCase().slice(0, 2), planId: sp.planId ?? "", from: day(sp.from), to: day(sp.to, true), groupBy: GROUP_BY.includes(sp.groupBy as never) ? (sp.groupBy as string) : "promotion" };
  const [a, list, cat] = await Promise.all([loadAnalytics(q), loadPromotions(), loadCatalog()]);
  const exportHref = "/admin/promotions/analytics/export?" + new URLSearchParams({ ...q, from: sp.from ?? "", to: sp.to ?? "" }).toString();
  return (
    <>
      <PageTitle title="Promotion analytics" sub="Abandoned checkouts are never counted as conversions: a redemption exists only after a verified successful payment." action={<div className="flex gap-2"><Link href="/admin/promotions" className="btn-outline">Back</Link><a href={exportHref} className="btn-primary">Export CSV</a></div>} />
      <form className="mb-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <select name="promotionId" defaultValue={q.promotionId} className="input"><option value="">All promotions</option>{list.ok && list.data.promotions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select name="productId" defaultValue={q.productId} className="input"><option value="">All products</option>{cat.ok && cat.data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select name="planId" defaultValue={q.planId} className="input"><option value="">All plans</option>{cat.ok && cat.data.products.flatMap((p) => p.plans.map((x) => <option key={x.id} value={x.id}>{p.name} · {x.name}</option>))}</select>
        <input name="country" defaultValue={q.country} maxLength={2} placeholder="Country (TN)" className="input" />
        <input name="from" type="date" defaultValue={sp.from ?? ""} className="input" aria-label="Activated from" />
        <input name="to" type="date" defaultValue={sp.to ?? ""} className="input" aria-label="Activated to" />
        <select name="groupBy" defaultValue={q.groupBy} className="input">{GROUP_BY.map((g) => <option key={g} value={g}>Group by {g.replace("_", " ")}</option>)}</select>
        <button className="btn-outline">Apply</button>
      </form>
      {!a.ok ? <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{errText(a.error)}</p> : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-6">
            {([["Checkout initiated", a.data.funnel.initiated], ["Payment pending", a.data.funnel.pending], ["Payment successful", a.data.funnel.succeeded], ["Payment failed", a.data.funnel.failed], ["Checkout expired", a.data.funnel.expired], ["Promotion expired, no purchase", a.data.funnel.promotionExpiredWithoutPurchase]] as [string, number][]).map(([l, v]) => (
              <div key={l} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-ink-muted">{l}</p></div>
            ))}
          </div>
          <div className="table-wrap"><table><thead><tr><th>{q.groupBy.replace("_", " ")}</th><th>Eligible / allocated</th><th>Active</th><th>Expired</th><th>Redeemed</th><th>Conversion</th><th>Avg hours to purchase</th><th>Regular value</th><th>Discount granted</th><th>Revenue collected</th><th>Avg revenue / customer</th></tr></thead><tbody>
            {a.data.rows.map((r) => (
              <tr key={r.group}><td className="font-mono text-xs">{r.group}</td><td>{r.allocated}</td><td>{r.active}</td><td>{r.expired}</td><td>{r.redeemed}</td><td>{(r.conversionRate * 100).toFixed(1)}%</td><td>{r.avgHoursToPurchase ?? "—"}</td>
                <td>{money(r.regularValueMinor, r.currency)}</td><td>{money(r.discountMinor, r.currency)}</td><td>{money(r.revenueMinor, r.currency)}</td><td>{money(r.avgRevenuePerCustomerMinor, r.currency)}</td></tr>
            ))}
            {!a.data.rows.length && <tr><td colSpan={11} className="py-10 text-center text-ink-muted">No data for these filters yet.</td></tr>}
          </tbody></table></div>
        </>
      )}
    </>
  );
}
