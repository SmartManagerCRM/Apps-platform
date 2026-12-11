import { Cell, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export default async function Audit() {
  await requireStaff("audit");
  const rows = await sql`SELECT a.*, u.email FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 300`;
  return (
    <>
      <PageTitle title="Audit log" sub="Security-relevant actions by staff and customers (latest 300)." />
      <div className="table-wrap"><table><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead><tbody>
        {rows.map((r) => <tr key={r.id}><td><Cell v={r.created_at} /></td><td dir="ltr" className="text-start">{r.email ?? "—"}</td><td className="font-mono text-xs">{r.action}</td><td className="font-mono text-xs">{r.entity}</td><td className="max-w-xs truncate font-mono text-xs">{Object.keys(r.meta ?? {}).length ? JSON.stringify(r.meta) : ""}</td></tr>)}
      </tbody></table></div>
    </>
  );
}
