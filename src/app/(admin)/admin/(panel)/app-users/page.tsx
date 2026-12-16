import Link from "next/link";
import { PageTitle } from "@/components/admin/AdminUI";
import { APP_USER_FILTERS, APP_USERS_PAGE, loadAppUsers, type AppUser, type AppUserFilter } from "@/lib/activation";
import { requireStaff } from "@/lib/session";
import LiveRefresh from "./LiveRefresh";

export const dynamic = "force-dynamic";

const FILTER_LABEL: Record<AppUserFilter, string> = { all: "Everyone", trial: "In trial", expired: "Trial ended", paid: "Paid", signedin: "Signed in (has e-mail)" };
const when = (ms: number | null) => (ms ? new Date(ms).toISOString().slice(0, 16).replace("T", " ") : "—");
const STATUS: Record<AppUser["status"], { text: string; cls: string }> = {
  paid: { text: "paid", cls: "bg-emerald-50 text-emerald-700" },
  trial: { text: "in trial", cls: "bg-sky-50 text-sky-700" },
  trial_expired: { text: "trial ended", cls: "bg-rose-50 text-rose-700" },
};
const MESSAGE = {
  not_configured: "The activation service is not connected yet. Set ACTIVATION_API_URL and ACTIVATION_API_TOKEN in the site's environment (see docs/ENVIRONMENT.md), then restart.",
  unauthorized: "The activation service refused the token. Check ACTIVATION_API_TOKEN (it must be the website read-only token).",
  unavailable: "The activation service could not be reached right now. This page retries automatically.",
} as const;

export default async function AppUsers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("app_users");
  const sp = await searchParams;
  const filter = (APP_USER_FILTERS as readonly string[]).includes(sp.filter ?? "") ? (sp.filter as AppUserFilter) : "all";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const r = await loadAppUsers({ filter, q, page });
  const href = (over: Record<string, string>) => `/admin/app-users?${new URLSearchParams({ filter, q, page: String(page), ...over })}`;

  return (
    <>
      <PageTitle title="App users" sub="One row per phone that started using SmartManager Installments: when it was first opened, trial status, who signed in, and who paid. Updates automatically." action={<LiveRefresh />} />
      {!r.ok ? <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{MESSAGE[r.reason]}{r.reason === "unavailable" && <LiveRefresh seconds={10} />}</p> : (
        <>
          {r.stats && (
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Users (devices)", r.stats.installations], ["New today", r.stats.newToday], ["New (7 days)", r.stats.new7d], ["Active (7 days)", r.stats.active7d], ["Signed in", r.stats.signedIn], ["In trial", r.stats.trialsRunning], ["Paid customers", r.stats.paidCustomers], ["Payments", r.stats.paymentsSucceeded]] as [string, number][]).map(([label, n]) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-2xl font-bold">{n}</p><p className="text-xs text-ink-muted">{label}</p></div>
              ))}
            </div>
          )}
          <form className="mb-4 flex flex-wrap gap-2">
            <select name="filter" defaultValue={filter} className="input max-w-[14rem]">{APP_USER_FILTERS.map((f) => <option key={f} value={f}>{FILTER_LABEL[f]}</option>)}</select>
            <input name="q" defaultValue={q} placeholder="E-mail or installation ID" className="input max-w-sm" />
            <button className="btn-outline">Apply</button>
          </form>
          <div className="table-wrap"><table><thead><tr><th>First opened</th><th>Last active</th><th>Status</th><th>E-mail</th><th>App</th><th>Platform</th><th>Trial ends</th><th>Installation</th></tr></thead><tbody>
            {r.users.map((u) => (
              <tr key={u.installationId}>
                <td>{when(u.firstSeen)}</td><td>{when(u.lastSeen)}</td>
                <td><span className={`chip ${STATUS[u.status].cls}`}>{STATUS[u.status].text}</span></td>
                <td dir="ltr" className="text-start">{u.email ?? <span className="text-ink-muted">anonymous</span>}</td>
                <td>{u.appVersion ?? "—"}</td><td>{u.platform ?? "—"}</td><td>{u.lifetime ? "lifetime" : when(u.trialExpiresAt)}</td>
                <td dir="ltr" className="text-start font-mono text-xs">{u.installationId}</td>
              </tr>
            ))}
            {!r.users.length && <tr><td colSpan={8} className="py-10 text-center text-ink-muted">No users match.</td></tr>}
          </tbody></table></div>
          <div className="mt-4 flex items-center gap-3 text-sm">
            {page > 1 ? <Link className="btn-outline" href={href({ page: String(page - 1) })}>Previous</Link> : <span />}
            <span className="text-ink-muted">{r.total ? (page - 1) * APP_USERS_PAGE + 1 : 0}–{Math.min(page * APP_USERS_PAGE, r.total)} of {r.total}</span>
            {page * APP_USERS_PAGE < r.total && <Link className="btn-outline" href={href({ page: String(page + 1) })}>Next</Link>}
          </div>
          <p className="mt-6 text-xs text-ink-muted">One row = one phone: reinstalling or updating the app on the same phone is not counted again (apps installed before 17 Dec 2026 may appear once per reinstall). Anonymous users have not signed in, so no e-mail is known. Payments and e-mails come from the app's activation service, not from this website's own customers.</p>
        </>
      )}
    </>
  );
}
