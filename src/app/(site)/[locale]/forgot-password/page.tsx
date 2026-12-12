import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { ForgotForm } from "@/components/AuthForms";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return { ...buildMetadata({ locale, path: "/forgot-password", title: `${t.auth.forgotTitle} | SmartManager`, description: t.auth.forgotText, noindex: true }), referrer: "no-referrer" };
}

export const dynamic = "force-dynamic"; // per-user page: never cached or shared
export default async function Forgot({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = await getDict(locale);
  return <AuthShell title={t.auth.forgotTitle} text={t.auth.forgotText}><ForgotForm t={t.auth} locale={locale} /></AuthShell>;
}
