import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "../../globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { JsonLd, orgJsonLd, websiteJsonLd } from "@/lib/seo";
import { dirOf, isLocale } from "@/lib/i18n/config";
import { getDict } from "@/lib/i18n";
import { getContact } from "@/lib/content";
import { env } from "@/lib/env";

export const revalidate = 300;
export const viewport: Viewport = { themeColor: "#101C35", width: "device-width", initialScale: 1 };
export const metadata: Metadata = { metadataBase: new URL(env.siteUrl), applicationName: "SmartManager", icons: { icon: "/icon.svg" } };


export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, contact] = await Promise.all([getDict(locale), getContact()]);
  return (
    <html lang={locale} dir={dirOf(locale)}>
      <body>
        <Header locale={locale} t={{ ...t.nav }} />
        <main id="main">{children}</main>
        <Footer locale={locale} t={t.footer} contact={contact} />
        <JsonLd data={orgJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
      </body>
    </html>
  );
}
