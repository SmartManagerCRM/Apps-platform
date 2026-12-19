import Link from "next/link";
import { Flash, PageTitle } from "@/components/admin/AdminUI";
import { promotionStatusAction } from "@/app/actions/promotions";
import { errText, loadOverview, loadPromotions, TRIGGER_LABEL, type Promotion } from "@/lib/promotions";
import { when } from "@/components/admin/AppData";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";
const CHIP: Record<string, string> = { active: "bg-emerald-50 text-emerald-700", scheduled: "bg-sky-50 text-sky-700", draft: "bg-slate-100 text-slate-600", paused: "bg-amber-50 text-amber-800", expired: "bg-rose-50 text-rose-700", archived: "bg-slate-100 text-slate-500" };
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const label = (p: Promotion) => (p.type === "percentage" ? `${p.percent}% off` : p.type === "fixed" ? `${(p.value / 100).toFixed(2)} ${p.currency} off` : `price ${(p.value / 100).toFixed(2)} ${p.currency}`);
const dur = (h: number) => (h % 168 === 0 ? `${h / 168} wk` : h % 24 === 0 ? `${h / 24} d` : `${h} h`);

function Actions({ p }: { p: Promotion }) {
  const s = p.effectiveStatus;
  const btn = (action: string, text: string, cls = "btn-outline btn-sm") => (
    <form action={promotionStatusAction} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value={action} /><input type="hidden" name="to" value="/admin/promotions" /><button className={cls}>{text}</button></form>
  );
  return (
    <div className="flex flex-wrap gap-1.5">
      {p.status === "draft" && btn("activate", "Activate", "btn-primary btn-sm")}
      {(s === "active" || s === "scheduled") && btn("pause", "Pause")}
      {s === "paused" && btn("resume", "Resume")}
      {["active", "scheduled", "paused"].includes(s) && btn("end", "End")}
      {btn("duplicate", "Duplicate")}
      {(["draft", "expired", "paused"].includes(s) || p.status === "expired") && btn("archive", "Archive")}
    </div>
  );
}

export default async function Promotions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("promotions");
  const sp = await searchParams;
  const [ov, list] = await Promise.all([loadOverview(), loadPromotions()]);
  return (
    <>
      <PageTitle title="Promotions & Discounts" sub="One central place for every SmartManager promotion. Rules live in the activation service; customers receive their offer automatically, and the real Dodo checkout applies the discounted amount."
        action={<div className="flex gap-2"><Link href="/admin/promotions/analytics" className="btn-outline">Analytics</Link><Link href="/admin/promotions/new" className="btn-primary">New promotion</Link></div>} />
      <Flash sp={sp} />
      {!ov.ok ? <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{errText(ov.error)}</p> : (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([["Total promotions", ov.data.total], ["Active", ov.data.byStatus.active], ["Scheduled", ov.data.byStatus.scheduled], ["Expired", ov.data.byStatus.expired],
            ["Eligible customers", ov.data.eligibleCustomers], ["Redeemed", ov.data.redeemed], ["Conversion rate", pct(ov.data.conversionRate)],
            ["Discounted sales", Object.entries(ov.data.discountedSalesMinorByCurrency).map(([c, m]) => `${(m / 100).toFixed(2)} ${c}`).join(" · ") || "—"]] as [string, string | number][]).map(([l, v]) => (
            <div key={l} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-ink-muted">{l}</p></div>
          ))}
        </div>
      )}
      {list.ok && (
        <div className="table-wrap"><table><thead><tr><th>Promotion</th><th>Status</th><th>Offer</th><th>Trigger</th><th>Products</th><th>Allocated</th><th>Active</th><th>Redeemed</th><th>Window</th><th>Actions</th></tr></thead><tbody>
          {list.data.promotions.map((p) => (
            <tr key={p.id}>
              <td><Link className="font-semibold text-brand hover:underline" href={`/admin/promotions/${p.id}`}>{p.name}</Link></td>
              <td><span className={`chip ${CHIP[p.effectiveStatus] ?? ""}`}>{p.effectiveStatus}</span></td>
              <td>{label(p)} · {dur(p.durationHours)}</td><td className="text-xs">{TRIGGER_LABEL[p.trigger] ?? p.trigger}</td>
              <td className="text-xs">{(p.products ?? []).map((x) => x.productId).join(", ")}</td>
              <td>{p.counts?.allocated ?? 0}</td><td>{p.counts?.active ?? 0}</td><td>{p.counts?.redeemed ?? 0}</td>
              <td className="text-xs">{when(p.startAt)} → {p.endAt ? when(p.endAt) : "open"}</td>
              <td><Actions p={p} /></td>
            </tr>
          ))}
          {!list.data.promotions.length && <tr><td colSpan={10} className="py-10 text-center text-ink-muted">No promotions yet. Create the first one.</td></tr>}
        </tbody></table></div>
      )}
      {!list.ok && ov.ok && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{errText(list.error)}</p>}
    </>
  );
}
