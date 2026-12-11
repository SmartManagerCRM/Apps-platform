import { Flash, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { adapterKeys, getAdapter } from "@/lib/payments/registry";
import { createProvider, saveProvider } from "@/app/actions/admin";
import { env } from "@/lib/env";

export default async function Payments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("payments");
  const sp = await searchParams;
  const rows = await sql`SELECT * FROM payment_providers ORDER BY key`;
  const missing = adapterKeys().filter((k) => !rows.some((r) => r.key === k));
  return (
    <>
      <PageTitle title="Payment providers" sub="Providers are disabled until their webhook secret exists in the server environment. Secrets are never stored in the database. Entitlements are granted only after a verified webhook." />
      <Flash sp={sp} />
      <div className="space-y-4">
        {rows.map((r) => {
          const secretSet = !!(r.secret_env_name && process.env[r.secret_env_name]);
          return (
            <form key={r.id} action={saveProvider.bind(null, r.id)} className="card grid gap-4 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{r.key}</h2><span className={`chip ${r.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{r.enabled ? "enabled" : "disabled"}</span></div>
              <div><label className="label">Display name</label><input name="display_name" defaultValue={r.display_name} className="input" /></div>
              <div><label className="label">Webhook secret — environment variable name</label><input name="secret_env_name" defaultValue={r.secret_env_name ?? ""} className="input font-mono" dir="ltr" placeholder="PAY_PROVIDER_WEBHOOK_SECRET" />
                <p className={`mt-1 text-xs ${secretSet ? "text-emerald-700" : "text-amber-700"}`}>{secretSet ? "Secret is set on the server." : "Secret is NOT set on the server — the provider cannot be enabled."}</p></div>
              <div className="sm:col-span-2 rounded-xl bg-surface p-3 text-xs" dir="ltr"><p><b>Webhook URL:</b> {env.siteUrl}/api/webhooks/{r.key}</p><p className="mt-1"><b>Adapter:</b> {getAdapter(r.key)?.label ?? "adapter missing in code"}</p></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={r.enabled} className="h-4 w-4 accent-brand" />Enabled</label>
              <div className="text-end"><button className="btn-primary btn-sm">Save</button></div>
            </form>
          );
        })}
        {missing.length > 0 && (
          <form action={createProvider} className="card flex flex-wrap items-end gap-3 p-5"><div><label className="label">Register adapter</label><select name="key" className="input">{missing.map((k) => <option key={k}>{k}</option>)}</select></div><div><label className="label">Display name</label><input name="display_name" className="input" /></div><button className="btn-primary btn-sm">Add (disabled)</button></form>
        )}
      </div>
    </>
  );
}
