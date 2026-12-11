import { Cell, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export default async function Subscriptions() {
  await requireStaff("subscriptions");
  const rows = await sql`SELECT s.*, p.slug AS product, pr.key AS provider FROM subscriptions s LEFT JOIN products p ON p.id = s.product_id LEFT JOIN payment_providers pr ON pr.id = s.provider_id ORDER BY s.created_at DESC LIMIT 300`;
  const cols = ["email", "product", "provider", "status", "current_period_end", "cancel_at_period_end", "provider_subscription_ref"] as const;
  return (
    <>
      <PageTitle title="Subscriptions" sub="Synchronised from provider webhooks (read-only)." />
      <div className="table-wrap"><table><thead><tr>{cols.map((c) => <th key={c}>{c.replace(/_/g, " ")}</th>)}</tr></thead><tbody>
        {rows.map((r) => <tr key={r.id}>{cols.map((c) => <td key={c} className="break-all"><Cell v={r[c]} /></td>)}</tr>)}
        {!rows.length && <tr><td colSpan={cols.length} className="py-10 text-center text-ink-muted">No subscriptions yet.</td></tr>}
      </tbody></table></div>
    </>
  );
}
