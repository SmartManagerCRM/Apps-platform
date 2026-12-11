import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Success({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = await getDict(locale);
  return (
    <section className="container-x max-w-xl py-20 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600"><Icon name="check" className="h-8 w-8" /></span>
      <h1 className="mt-6 text-3xl font-extrabold">{t.checkout.successTitle}</h1>
      <p className="mt-3 text-ink-muted">{t.checkout.successText}</p>
      <Link href={`/${locale}/account`} className="btn-primary mt-8">{t.checkout.goAccount}</Link>
    </section>
  );
}
