import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/admin/Bits";
import { Cell, Flash, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { processDeletion, setUserStatus } from "@/app/actions/admin";

export default async function Customer({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("customers");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [u] = await sql`SELECT * FROM users WHERE id = ${id} AND role = 'customer'`;
  if (!u) notFound();
  const [orders, subs, lic, ent] = await Promise.all([
    sql`SELECT o.*, p.slug FROM orders o LEFT JOIN products p ON p.id = o.product_id WHERE o.user_id = ${id} OR lower(o.email) = lower(${u.email}) ORDER BY o.created_at DESC LIMIT 50`,
    sql`SELECT s.*, p.slug FROM subscriptions s LEFT JOIN products p ON p.id = s.product_id WHERE s.user_id = ${id} OR lower(s.email) = lower(${u.email})`,
    sql`SELECT l.*, p.slug FROM licenses l JOIN products p ON p.id = l.product_id WHERE l.user_id = ${id} OR lower(l.email) = lower(${u.email})`,
    sql`SELECT e.*, p.slug FROM entitlements e JOIN products p ON p.id = e.product_id WHERE e.user_id = ${id} OR lower(e.email) = lower(${u.email})`,
  ]);
  const sp = await searchParams;
  return (
    <>
      <PageTitle title={u.name || u.email} sub={u.email} action={
        <div className="flex gap-2">
          {u.status === "active" ? <form action={setUserStatus.bind(null, id, "suspended")}><ConfirmButton message="Suspend this customer and end their sessions?">Suspend</ConfirmButton></form> : u.status === "suspended" ? <form action={setUserStatus.bind(null, id, "active")}><button className="btn-outline btn-sm">Reactivate</button></form> : null}
          {u.deletion_requested_at && u.status === "active" && <form action={processDeletion.bind(null, id)}><ConfirmButton message="Anonymise this account permanently?">Process deletion</ConfirmButton></form>}
        </div>} />
      <Flash sp={sp} />
      <dl className="card mb-6 grid gap-3 p-5 text-sm sm:grid-cols-4">
        <div><dt className="text-xs uppercase text-ink-muted">Status</dt><dd>{u.status}</dd></div><div><dt className="text-xs uppercase text-ink-muted">Language</dt><dd>{u.preferred_language}</dd></div>
        <div><dt className="text-xs uppercase text-ink-muted">Verified</dt><dd><Cell v={!!u.email_verified_at} /></dd></div><div><dt className="text-xs uppercase text-ink-muted">Deletion requested</dt><dd><Cell v={u.deletion_requested_at} /></dd></div>
      </dl>
      {[["Orders", orders, ["slug", "status", "amount", "currency", "provider_order_ref", "created_at"]], ["Subscriptions", subs, ["slug", "status", "current_period_end", "cancel_at_period_end"]], ["Licenses", lic, ["slug", "license_key", "status", "expires_at"]], ["Entitlements", ent, ["slug", "status", "valid_until"]]].map(([title, rows, cols]: any) => (
        <section key={title} className="mb-6"><h2 className="mb-2 font-bold">{title}</h2>
          <div className="table-wrap"><table><thead><tr>{cols.map((c: string) => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((r: any) => <tr key={r.id}>{cols.map((c: string) => <td key={c}><Cell v={r[c]} /></td>)}</tr>)}{!rows.length && <tr><td colSpan={cols.length} className="text-ink-muted">None</td></tr>}</tbody></table></div></section>
      ))}
    </>
  );
}
