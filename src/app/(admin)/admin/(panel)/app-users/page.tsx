import { PageTitle } from "@/components/admin/AdminUI";
import { Pager, ProductSelect, StatusChip, Unavailable, when } from "@/components/admin/AppData";
import { APP_PAGE, APP_USER_FILTERS, loadAppProducts, loadAppUsers, type AppUserFilter } from "@/lib/activation";
import { requireStaff } from "@/lib/session";
import LiveRefresh from "./LiveRefresh";

export const dynamic = "force-dynamic";

const FILTER_LABEL: Record<AppUserFilter, string> = { all: "Everyone", trial: "In trial", expired: "Trial ended", paid: "Paid", signedin: "Signed in (has e-mail)" };

export default async function AppUsers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("app_users");
  const sp = await searchParams;
  const filter = (APP_USER_FILTERS as readonly string[]).includes(sp.filter ?? "") ? (sp.filter as AppUserFilter) : "all";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const product = (sp.product ?? "").trim().slice(0, 64);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const [r, pr] = await Promise.all([loadAppUsers({ filter, q, page, product: product || undefined }), loadAppProducts()]);
  const products = pr.ok ? pr.products : [];
  const href = (p: number) => `/admin/app-users?${new URLSearchParams({ filter, q, product, page: String(p) })}`;

  return (
    <>
      <PageTitle title="App users" sub="One row per phone that started using one of the SmartManager apps: product, when it was first opened, trial status, who signed in, and who paid. Updates automatically." action={<LiveRefresh />} />
      {!r.ok ? <><Unavailable f={r} /><LiveRefresh seconds={10} /></> : (
        <>
          {r.stats && r.stats.byProduct.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2" aria-label="Users per product">
              <a href={`/admin/app-users?filter=${filter}`} className={`chip ${!product ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-200"}`}>All products</a>
              {r.stats.byProduct.map((b) => (
                <a key={b.id} href={`/admin/app-users?filter=${filter}&product=${encodeURIComponent(b.id)}`} className={`chip ${product === b.id ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-200"}`}>{b.name ?? b.id} · {b.users}</a>
              ))}
            </div>
          )}
          {r.stats && (
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Users (devices)", r.stats.installations], ["New today", r.stats.newToday], ["New (7 days)", r.stats.new7d], ["Active (7 days)", r.stats.active7d], ["Signed in", r.stats.signedIn], ["In trial", r.stats.trialsRunning], ["Paid customers", r.stats.paidCustomers], ["Payments", r.stats.paymentsSucceeded]] as [string, number][]).map(([label, n]) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-2xl font-bold">{n}</p><p className="text-xs text-ink-muted">{label}{product ? " · this product" : ""}</p></div>
              ))}
            </div>
          )}
          <form className="mb-4 flex flex-wrap gap-2">
            <ProductSelect products={products} value={product} />
            <select name="filter" defaultValue={filter} className="input max-w-[14rem]">{APP_USER_FILTERS.map((f) => <option key={f} value={f}>{FILTER_LABEL[f]}</option>)}</select>
            <input name="q" defaultValue={q} placeholder="E-mail or installation ID" className="input max-w-sm" />
            <button className="btn-outline">Apply</button>
          </form>
          <div className="table-wrap"><table><thead><tr><th>Product</th><th>First opened</th><th>Last active</th><th>Status</th><th>E-mail</th><th>App</th><th>Platform</th><th>Trial ends</th><th>Installation</th></tr></thead><tbody>
            {r.users.map((u) => (
              <tr key={u.installationId}>
                <td className="font-semibold">{u.productName ?? u.productId}</td><td>{when(u.firstSeen)}</td><td>{when(u.lastSeen)}</td>
                <td><StatusChip status={u.status} /></td>
                <td dir="ltr" className="text-start">{u.email ?? <span className="text-ink-muted">anonymous</span>}</td>
                <td>{u.appVersion ?? "—"}</td><td>{u.platform ?? "—"}</td><td>{u.lifetime ? "lifetime" : when(u.trialExpiresAt)}</td>
                <td dir="ltr" className="text-start font-mono text-xs">{u.installationId}</td>
              </tr>
            ))}
            {!r.users.length && <tr><td colSpan={9} className="py-10 text-center text-ink-muted">No users match.</td></tr>}
          </tbody></table></div>
          <Pager page={page} total={r.total} per={APP_PAGE} href={href} />
          <p className="mt-6 text-xs text-ink-muted">One row = one phone per product: reinstalling or updating the app on the same phone is not counted again (apps installed before 17 Dec 2026 may appear once per reinstall). Anonymous users have not signed in, so no e-mail is known.</p>
        </>
      )}
    </>
  );
}
