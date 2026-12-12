import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { checkEmailToken } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return { ...buildMetadata({ locale, path: "/verify-email", title: `${t.auth.verifyTitle} | SmartManager`, description: t.auth.verifyTitle, noindex: true }), referrer: "no-referrer" };
}

export const dynamic = "force-dynamic"; // per-user page: never cached or shared
export default async function Verify({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { token = "" } = await searchParams;
  const t = await getDict(locale);
  const uid = token ? await checkEmailToken(token, "verify", true) : null;
  if (uid) await sql`UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = ${uid}`;
  return (
    <AuthShell title={t.auth.verifyTitle}>
      <p className={`rounded-xl p-3 text-sm ${uid ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{uid ? t.auth.verified : t.auth.verifyFail}</p>
      <Link href={`/${locale}/account`} className="btn-primary mt-5 w-full">{t.checkout.goAccount}</Link>
    </AuthShell>
  );
}
