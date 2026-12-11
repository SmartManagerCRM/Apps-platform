import { Flash, PageTitle } from "@/components/admin/AdminUI";
import { requireStaff } from "@/lib/session";
import { getContact } from "@/lib/content";
import { saveContactSettings } from "@/app/actions/admin";
import { env } from "@/lib/env";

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
      <div className="card mt-6 max-w-2xl p-5 text-sm"><h2 className="mb-2 font-bold">Runtime environment (read-only)</h2>
        <dl className="grid grid-cols-2 gap-2"><dt className="text-ink-muted">Environment</dt><dd>{env.appEnv}</dd><dt className="text-ink-muted">Site URL</dt><dd dir="ltr">{env.siteUrl}</dd><dt className="text-ink-muted">Email provider</dt><dd>{process.env.RESEND_API_KEY ? "configured" : "not configured"}</dd><dt className="text-ink-muted">Google sign-in</dt><dd>{process.env.GOOGLE_CLIENT_ID ? "configured" : "not configured"}</dd><dt className="text-ink-muted">Turnstile</dt><dd>{process.env.TURNSTILE_SECRET_KEY ? "configured" : "not configured"}</dd></dl></div>
    </>
  );
}
