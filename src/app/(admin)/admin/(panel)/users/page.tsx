import { Flash, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff, STAFF_ROLES } from "@/lib/session";
import { createStaff, updateStaff } from "@/app/actions/admin";

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("users");
  const sp = await searchParams;
  const rows = await sql`SELECT id, email, name, role, status, created_at FROM users WHERE role <> 'customer' ORDER BY created_at`;
  return (
    <>
      <PageTitle title="Staff & roles" sub="Super Admin: everything. Content Manager: catalog, pricing, media, downloads, FAQ, pages, legal, SEO, languages. Support Manager: customers, purchases, subscriptions, licenses, messages, downloads." />
      <Flash sp={sp} />
      <div className="table-wrap mb-8"><table><thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Status</th><th /></tr></thead><tbody>
        {rows.map((r) => (
          <tr key={r.id}><td dir="ltr" className="text-start">{r.email}</td><td>{r.name}</td>
            <td colSpan={3}>{r.id === me.id ? <span className="text-ink-muted">{r.role} (you)</span> : (
              <form action={updateStaff.bind(null, r.id)} className="flex flex-wrap items-center gap-2">
                <select name="role" defaultValue={r.role} className="input max-w-[200px]">{[...STAFF_ROLES, "customer"].map((x) => <option key={x}>{x}</option>)}</select>
                <select name="status" defaultValue={r.status} className="input max-w-[140px]"><option>active</option><option>suspended</option></select><button className="btn-outline btn-sm">Update</button></form>)}</td></tr>
        ))}</tbody></table></div>
      <form action={createStaff} className="card grid max-w-3xl gap-3 p-5 sm:grid-cols-4"><h2 className="font-bold sm:col-span-4">Invite staff member</h2>
        <input name="name" placeholder="Name" required className="input" /><input name="email" type="email" placeholder="Email" required className="input" dir="ltr" />
        <select name="role" className="input">{STAFF_ROLES.map((x) => <option key={x}>{x}</option>)}</select><button className="btn-primary btn-sm">Send invitation</button>
        <p className="text-xs text-ink-muted sm:col-span-4">The invitee receives a password-setup link by email.</p></form>
    </>
  );
}
