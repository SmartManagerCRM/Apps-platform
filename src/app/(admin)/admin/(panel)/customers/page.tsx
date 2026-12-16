import Link from "next/link";
import { Cell, Flash, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { Pager, ProductSelect, SourceTabs, StatusChip, Unavailable, when } from "@/components/admin/AppData";
import { APP_PAGE, loadAppCustomers, loadAppProducts } from "@/lib/activation";

export default async function Customers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("customers");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  if (sp.source === "apps") return <AppCustomers sp={sp} q={q} />;
  const rows = await sql`SELECT id, email, name, status, email_verified_at IS NOT NULL AS verified, deletion_requested_at, created_at FROM users
    WHERE role = 'customer' ${q ? sql`AND (lower(email) LIKE ${"%" + q.toLowerCase() + "%"} OR lower(name) LIKE ${"%" + q.toLowerCase() + "%"})` : sql``}
    ${sp.deletion ? sql`AND deletion_requested_at IS NOT NULL` : sql``} ORDER BY created_at DESC LIMIT 200`;
  return (
    <>
      <PageTitle title="Customers" sub="Optional customer accounts." />
      <SourceTabs base="/admin/customers" source="site" />
      <Flash sp={sp} />
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Search email or name" className="input max-w-sm" /><button className="btn-outline">Search</button></form>
      <div className="table-wrap"><table><thead><tr><th>Email</th><th>Name</th><th>Status</th><th>Verified</th><th>Deletion requested</th><th>Joined</th><th /></tr></thead><tbody>
        {rows.map((r) => <tr key={r.id}><td dir="ltr" className="text-start">{r.email}</td><td>{r.name}</td><td>{r.status}</td><td><Cell v={r.verified} /></td><td><Cell v={r.deletion_requested_at} /></td><td><Cell v={r.created_at} /></td><td className="text-end"><Link className="font-semibold text-brand" href={`/admin/customers/${r.id}`}>View</Link></td></tr>)}
        {!rows.length && <tr><td colSpan={7} className="py-10 text-center text-ink-muted">No customers.</td></tr>}
      </tbody></table></div>
    </>
  );
}

/** Customers of the installable apps (signed in with an e-mail): which products each one uses and whether they are in trial or paid. */
async function AppCustomers({ sp, q }: { sp: Record<string, string | undefined>; q: string }) {
  const product = (sp.product ?? "").trim().slice(0, 64);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const [r, pr] = await Promise.all([loadAppCustomers({ q, page, product: product || undefined }), loadAppProducts()]);
  const href = (p: number) => `/admin/customers?${new URLSearchParams({ source: "apps", q, product, page: String(p) })}`;
  return (
    <>
      <PageTitle title="Customers" sub="People who signed in to the installable apps, and which product each one uses." />
      <SourceTabs base="/admin/customers" source="apps" />
      {!r.ok ? <Unavailable f={r} /> : (
        <>
          <form className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="source" value="apps" />
            <ProductSelect products={pr.ok ? pr.products : []} value={product} />
            <input name="q" defaultValue={q} placeholder="Search e-mail" className="input max-w-sm" />
            <button className="btn-outline">Apply</button>
          </form>
          <div className="table-wrap"><table><thead><tr><th>E-mail</th><th>Verified</th><th>Products used</th><th>Joined</th><th>Last sign-in</th></tr></thead><tbody>
            {r.customers.map((c) => (
              <tr key={c.id}>
                <td dir="ltr" className="text-start">{c.email}</td><td>{c.emailVerified ? "yes" : "no"}</td>
                <td><ul className="space-y-1">{c.products.length ? c.products.map((p) => (
                  <li key={p.productId} className="flex flex-wrap items-center gap-2"><span className="font-semibold">{p.productName ?? p.productId}</span><StatusChip status={p.status} />{p.entitlement && <span className="text-xs text-ink-muted">{p.entitlement}</span>}<span className="text-xs text-ink-muted">{p.devices} device{p.devices === 1 ? "" : "s"}</span></li>
                )) : <li className="text-ink-muted">—</li>}</ul></td>
                <td>{when(c.createdAt)}</td><td>{when(c.lastLoginAt)}</td>
              </tr>
            ))}
            {!r.customers.length && <tr><td colSpan={5} className="py-10 text-center text-ink-muted">No app customers match.</td></tr>}
          </tbody></table></div>
          <Pager page={page} total={r.total} per={APP_PAGE} href={href} />
        </>
      )}
    </>
  );
}
