import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash, PageTitle } from "@/components/admin/AdminUI";
import PromotionForm from "@/components/admin/PromotionForm";
import { when } from "@/components/admin/AppData";
import { assignPromotionAction, cancelEntitlementAction, promotionStatusAction, updatePromotionAction } from "@/app/actions/promotions";
import { errText, loadCatalog, loadPromotion } from "@/lib/promotions";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PromotionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("promotions");
  const { id } = await params; const sp = await searchParams;
  const [r, cat] = await Promise.all([loadPromotion(id), loadCatalog()]);
  if (!r.ok) { if (r.error === "not_found") notFound(); return <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{errText(r.error)}</p>; }
  if (!cat.ok) return <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{errText(cat.error)}</p>;
  const p = r.data.promotion; const s = p.effectiveStatus;
  const act = (action: string, text: string, cls = "btn-outline") => <form action={promotionStatusAction} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value={action} /><button className={cls}>{text}</button></form>;
  return (
    <>
      <PageTitle title={p.name} sub={`Status: ${s}. Created ${when(p.createdAt)} by ${p.createdBy}.`} action={<Link href="/admin/promotions" className="btn-outline">Back to promotions</Link>} />
      <Flash sp={sp} />
      <div className="mb-5 flex flex-wrap gap-2">
        {p.status === "draft" && act("activate", "Activate", "btn-primary")}
        {(s === "active" || s === "scheduled") && act("pause", "Pause")}
        {s === "paused" && act("resume", "Resume")}
        {["active", "scheduled", "paused"].includes(s) && act("end", "End promotion")}
        {act("duplicate", "Duplicate")}
        {(["draft", "expired", "paused"].includes(s) || p.status === "expired") && act("archive", "Archive")}
      </div>
      {p.status !== "draft" && <p className="mb-4 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">The discount, products and rules are locked once a promotion has been activated, so customers keep exactly the offer they received. To change them, duplicate this promotion. You can still edit the name, description, end date and redemption limit.</p>}
      <PromotionForm catalog={cat.data} promo={p} action={updatePromotionAction} partial={p.status !== "draft"} />

      {["active", "scheduled"].includes(s) && (
        <form action={assignPromotionAction} className="card mt-8 flex flex-wrap items-end gap-3 p-5">
          <input type="hidden" name="id" value={p.id} />
          <div className="min-w-[16rem] flex-1"><label className="label" htmlFor="email">Assign this offer to a customer (e-mail of an existing account)</label><input id="email" name="email" type="email" required className="input" /></div>
          <div><label className="label" htmlFor="productId">Product</label><select id="productId" name="productId" className="input">{(p.products ?? []).map((x) => <option key={x.productId} value={x.productId}>{x.productId}</option>)}</select></div>
          <button className="btn-outline">Assign</button>
        </form>
      )}

      <h2 className="mb-2 mt-8 text-lg font-semibold">Customer offers (latest 100)</h2>
      <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Product</th><th>Status</th><th>Received</th><th>Expires</th><th>Redeemed</th><th /></tr></thead><tbody>
        {r.data.entitlements.map((e) => (
          <tr key={e.id}><td dir="ltr" className="text-start">{e.email}</td><td className="text-xs">{e.productId}</td><td>{e.status}</td><td>{when(e.activatedAt)}</td><td>{when(e.expiresAt)}</td><td>{when(e.redeemedAt)}</td>
            <td>{e.status === "active" && <form action={cancelEntitlementAction}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="promotionId" value={p.id} /><button className="btn-outline btn-sm">Cancel offer</button></form>}</td></tr>
        ))}
        {!r.data.entitlements.length && <tr><td colSpan={7} className="py-8 text-center text-ink-muted">No customer has received this offer yet.</td></tr>}
      </tbody></table></div>
    </>
  );
}
