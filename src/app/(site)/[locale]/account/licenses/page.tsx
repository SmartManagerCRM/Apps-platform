import { notFound, redirect } from "next/navigation";
import { Empty, Status } from "@/components/AccountBits";
import { getDict } from "@/lib/i18n";
import { isLocale, pick } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";
import { myLicenses } from "@/lib/entitlements";
import { fmtDate } from "@/lib/format";

export default async function Licenses({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const u = await getUser(); if (!u) redirect(`/${locale}/login`);
  const [t, rows] = await Promise.all([getDict(locale), myLicenses(u)]);
  const c = t.account.cols;
  if (!rows.length) return <Empty text={t.account.empty.licenses} />;
  return (
    <div className="grid gap-4">
      {rows.map((r) => (
        <article key={r.id} className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{pick<any>(r.ptr, locale).name}</h2><Status v={r.status} t={t} /></div>
          <p className="mt-1 text-sm text-ink-muted">{(t.account.licenseTypes as Record<string, string>)[r.license_type] ?? r.license_type}</p>
          <p className="mt-3 text-xs font-semibold uppercase text-ink-muted">{c.key}</p>
          <p dir="ltr" className="mt-1 select-all break-all rounded-xl bg-surface p-3 text-start font-mono text-sm">{r.license_key}</p>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="text-xs uppercase text-ink-muted">{c.validity}</dt><dd>{r.license_type === "lifetime" ? t.account.lifetimeValidity : r.license_type === "subscription" && r.subscription_id ? t.account.validWhileSubscribed : r.expires_at ? fmtDate(r.expires_at, locale) : t.account.noExpiry}</dd></div>
            <div><dt className="text-xs uppercase text-ink-muted">{c.activation}</dt><dd>{r.activations.length} / {r.max_activations}</dd></div>
            <div><dt className="text-xs uppercase text-ink-muted">{c.devices}</dt><dd dir="auto">{r.activations.length ? r.activations.map((a: any) => a.device_label).join(", ") : "—"}</dd></div>
          </dl>
        </article>
      ))}
    </div>
  );
}
