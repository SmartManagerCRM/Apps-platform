import { Flash, PageTitle } from "@/components/admin/AdminUI";
import { requireStaff } from "@/lib/session";
import { getContact } from "@/lib/content";
import { saveContactSettings } from "@/app/actions/admin";
import { env } from "@/lib/env";
import { googleEnabled, googleRedirectUri } from "@/lib/google";
import { turnstileEnabled, turnstileSiteKey } from "@/lib/turnstile";

export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("settings");
  const sp = await searchParams;
  const c = await getContact();
  return (
    <>
      <PageTitle title="Website settings" sub="Contact details shown in the footer and on the contact page." />
      <Flash sp={sp} />
      <form action={saveContactSettings} className="card grid max-w-2xl gap-4 p-5">
        {([["supportEmail", "Support email"], ["businessEmail", "Business email"], ["phone", "Telephone"], ["location", "Location"]] as const).map(([k, l]) => (
          <div key={k}><label className="label" htmlFor={k}>{l}</label><input id={k} name={k} defaultValue={c[k]} required className="input" dir="ltr" /></div>
        ))}
        <button className="btn-primary w-fit">Save</button>
      </form>
      <div className="card mt-6 max-w-2xl p-5 text-sm">
        <h2 className="mb-1 font-bold">Sign-in &amp; security integrations (read-only)</h2>
        <p className="mb-3 text-ink-muted">These are configured with environment variables on the server (never stored in the database).</p>
        <ul className="space-y-3">
          <li><b>Google sign-in:</b> {googleEnabled() ? <span className="text-emerald-700">Enabled</span> : <span className="text-amber-700">Not configured</span>}
            <div className="text-xs text-ink-muted">Needs <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code>. Authorized redirect URI to register in Google Cloud: <code dir="ltr" className="select-all">{googleRedirectUri()}</code></div></li>
          <li><b>Cloudflare Turnstile (sign-in &amp; contact form):</b> {turnstileEnabled() ? <span className="text-emerald-700">Enabled</span> : <span className="text-amber-700">Not configured</span>}
            <div className="text-xs text-ink-muted">Needs <code>TURNSTILE_SITE_KEY</code> {turnstileSiteKey() ? "(set)" : "(missing)"} and <code>TURNSTILE_SECRET_KEY</code> {process.env.TURNSTILE_SECRET_KEY ? "(set)" : "(missing)"}.</div></li>
          <li><b>Email (Resend):</b> {process.env.RESEND_API_KEY ? <span className="text-emerald-700">Configured</span> : <span className="text-amber-700">Not configured — no email is sent</span>}</li>
        </ul>
      </div>
      <div className="card mt-6 max-w-2xl p-5 text-sm"><h2 className="mb-2 font-bold">Runtime environment (read-only)</h2>
        <dl className="grid grid-cols-2 gap-2"><dt className="text-ink-muted">Environment</dt><dd>{env.appEnv}</dd><dt className="text-ink-muted">Site URL</dt><dd dir="ltr">{env.siteUrl}</dd><dt className="text-ink-muted">Email provider</dt><dd>{process.env.RESEND_API_KEY ? "configured" : "not configured"}</dd><dt className="text-ink-muted">Google sign-in</dt><dd>{process.env.GOOGLE_CLIENT_ID ? "configured" : "not configured"}</dd><dt className="text-ink-muted">Turnstile</dt><dd>{process.env.TURNSTILE_SECRET_KEY ? "configured" : "not configured"}</dd></dl></div>
    </>
  );
}
