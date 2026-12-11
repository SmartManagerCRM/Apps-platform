import Link from "next/link";
import { Cell, Flash, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export default async function Customers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("customers");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const rows = await sql`SELECT id, email, name, status, email_verified_at IS NOT NULL AS verified, deletion_requested_at, created_at FROM users
    WHERE role = 'customer' ${q ? sql`AND (lower(email) LIKE ${"%" + q.toLowerCase() + "%"} OR lower(name) LIKE ${"%" + q.toLowerCase() + "%"})` : sql``}
    ${sp.deletion ? sql`AND deletion_requested_at IS NOT NULL` : sql``} ORDER BY created_at DESC LIMIT 200`;
  return (
    <>
      <PageTitle title="Customers" sub="Optional customer accounts." />
      <Flash sp={sp} />
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Search email or name" className="input max-w-sm" /><button className="btn-outline">Search</button></form>
      <div className="table-wrap"><table><thead><tr><th>Email</th><th>Name</th><th>Status</th><th>Verified</th><th>Deletion requested</th><th>Joined</th><th /></tr></thead><tbody>
        {rows.map((r) => <tr key={r.id}><td dir="ltr" className="text-start">{r.email}</td><td>{r.name}</td><td>{r.status}</td><td><Cell v={r.verified} /></td><td><Cell v={r.deletion_requested_at} /></td><td><Cell v={r.created_at} /></td><td className="text-end"><Link className="font-semibold text-brand" href={`/admin/customers/${r.id}`}>View</Link></td></tr>)}
        {!rows.length && <tr><td colSpan={7} className="py-10 text-center text-ink-muted">No customers.</td></tr>}
      </tbody></table></div>
    </>
  );
}
