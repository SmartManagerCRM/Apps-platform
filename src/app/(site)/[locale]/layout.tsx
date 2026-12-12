import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "../../globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import LangMemory from "@/components/LangMemory";
import Assistant from "@/components/Assistant";
import { JsonLd, orgJsonLd, websiteJsonLd } from "@/lib/seo";
import { dirOf, isLocale } from "@/lib/i18n/config";
import { getDict } from "@/lib/i18n";
import { getContact } from "@/lib/content";
import { env } from "@/lib/env";

// Public pages are cached (ISR): served instantly from the server cache and regenerated in the background every 5 minutes
// (admin edits also purge the cache immediately). Returning [] means nothing is pre-rendered at build time (no database needed
// during `next build`); each page is rendered on first request and then cached.
export const revalidate = 300;
export async function generateStaticParams() { return []; }
export const viewport: Viewport = { themeColor: "#101C35", width: "device-width", initialScale: 1 };
export const metadata: Metadata = { metadataBase: new URL(env.siteUrl), applicationName: "SmartManager" };
// Favicons come from the file conventions in src/app (favicon.ico, icon.svg, apple-icon.png) and apply to the public site AND /admin.


export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, contact] = await Promise.all([getDict(locale), getContact()]);
  return (
    <html lang={locale} dir={dirOf(locale)}>
      <body>
        <LangMemory locale={locale} />
        <Header locale={locale} t={{ ...t.nav }} />
        <main id="main">{children}</main>
        <Footer locale={locale} t={t.footer} contact={contact} />
        <Assistant t={t.mock} locale={locale} />
        <JsonLd data={orgJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
      </body>
    </html>
  );
}
