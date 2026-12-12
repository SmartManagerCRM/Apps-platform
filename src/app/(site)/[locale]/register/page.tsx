import { googleEnabled } from "@/lib/google";
import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { RegisterForm } from "@/components/AuthForms";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return { ...buildMetadata({ locale, path: "/register", title: `${t.auth.registerTitle} | SmartManager`, description: t.auth.registerText, noindex: true }), referrer: "no-referrer" };
}

export const dynamic = "force-dynamic"; // per-user page: never cached or shared
export default async function Register({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = await getDict(locale);
  return <AuthShell title={t.auth.registerTitle} text={t.auth.registerText}><RegisterForm t={t.auth} locale={locale} google={googleEnabled()} /></AuthShell>;
}
