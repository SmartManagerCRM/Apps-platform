import { googleEnabled } from "@/lib/google";
import { turnstileEnabled, turnstileSiteKey } from "@/lib/turnstile";
import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import { notFound, redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";
import { safeNext } from "@/lib/auth";


export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return { ...buildMetadata({ locale, path: "/login", title: `${t.auth.signInTitle} | SmartManager`, description: t.auth.signInText, noindex: true }), referrer: "no-referrer" };
}

export const dynamic = "force-dynamic"; // per-user page: never cached or shared
export default async function Login({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string; reset?: string; error?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const sp = await searchParams;
  if (await getUser()) redirect(safeNext(sp.next, locale));
  const t = await getDict(locale);
  return (
    <AuthShell title={t.auth.signInTitle} text={t.auth.signInText}>
      {sp.reset && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{t.auth.resetDone}</p>}
      {sp.error === "google" && <p className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{t.auth.errors.google}</p>}
      <LoginForm t={t.auth} locale={locale} next={sp.next} google={googleEnabled()} turnstileKey={turnstileEnabled() ? turnstileSiteKey() : ""} />
    </AuthShell>
  );
}
