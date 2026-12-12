import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { ResetForm } from "@/components/AuthForms";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { checkEmailToken } from "@/lib/auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return { ...buildMetadata({ locale, path: "/reset-password", title: `${t.auth.resetTitle} | SmartManager`, description: t.auth.resetTitle, noindex: true }), referrer: "no-referrer" };
}

export const dynamic = "force-dynamic"; // per-user page: never cached or shared
export default async function Reset({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { token = "" } = await searchParams;
  const t = await getDict(locale);
  const valid = token ? await checkEmailToken(token, "reset", false) : null;
  return (
    <AuthShell title={t.auth.resetTitle}>
      {valid ? <ResetForm t={t.auth} locale={locale} token={token} /> : <div><p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{t.auth.resetFail}</p><Link className="mt-4 inline-block text-sm font-semibold text-brand" href={`/${locale}/forgot-password`}>{t.auth.forgotTitle}</Link></div>}
    </AuthShell>
  );
}
