import { notFound, redirect } from "next/navigation";
import SettingsForms from "@/components/SettingsForms";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";
import { sql } from "@/lib/db";

export default async function Settings({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const u = await getUser(); if (!u) redirect(`/${locale}/login`);
  const t = await getDict(locale);
  const [r] = await sql`SELECT password_hash IS NOT NULL AS has FROM users WHERE id = ${u.id}`;
  return <SettingsForms save={t.common.save} t={t.account} auth={t.auth} locale={locale} hasPassword={r.has} user={{ name: u.name, email: u.email, language: u.preferredLanguage }} />;
}
