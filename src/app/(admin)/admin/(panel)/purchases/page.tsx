import { Cell, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export default async function Purchases({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("purchases");
  const { status } = await searchParams;
  const rows = await sql`SELECT o.*, p.slug AS product, pr.key AS provider FROM orders o LEFT JOIN products p ON p.id = o.product_id LEFT JOIN payment_providers pr ON pr.id = o.provider_id
    ${status ? sql`WHERE o.status = ${status}` : sql``} ORDER BY o.created_at DESC LIMIT 300`;
  const cols = ["created_at", "email", "product", "provider", "provider_order_ref", "amount", "currency", "status"] as const;
  return (
    <>
      <PageTitle title="Purchases" sub="Orders and transaction status. An order becomes “paid” only after a verified provider webhook; this list is read-only by design." />
      <p className="mb-4 flex flex-wrap gap-2 text-sm">{["", "pending", "paid", "failed", "refunded", "cancelled"].map((s) => <a key={s} href={s ? `?status=${s}` : "?"} className={`chip ${status === s || (!status && !s) ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-200"}`}>{s || "all"}</a>)}</p>
      <div className="table-wrap"><table><thead><tr>{cols.map((c) => <th key={c}>{c.replace("_", " ")}</th>)}</tr></thead><tbody>
        {rows.map((r) => <tr key={r.id}>{cols.map((c) => <td key={c} className={c === "email" || c === "provider_order_ref" ? "break-all" : ""}><Cell v={r[c]} /></td>)}</tr>)}
        {!rows.length && <tr><td colSpan={cols.length} className="py-10 text-center text-ink-muted">No orders yet.</td></tr>}
      </tbody></table></div>
    </>
  );
}
