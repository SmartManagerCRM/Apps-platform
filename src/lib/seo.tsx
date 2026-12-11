import type { Metadata } from "next";
import { env } from "./env";
import { locales, ogLocale, type Locale } from "./i18n/config";

/** Path WITHOUT locale prefix, e.g. "" or "/products/x". */
export function buildMetadata(opts: { locale: Locale; path: string; title: string; description: string; image?: string; noindex?: boolean; type?: "website" | "article" }): Metadata {
  const { locale, path, title, description } = opts;
  const url = `${env.siteUrl}/${locale}${path}`;
  const languages: Record<string, string> = Object.fromEntries(locales.map((l) => [l, `${env.siteUrl}/${l}${path}`]));
  languages["x-default"] = `${env.siteUrl}/en${path}`;
  const image = opts.image ?? `${env.siteUrl}/og-default.png`;
  return {
    title, description,
    alternates: { canonical: url, languages },
    robots: opts.noindex ? { index: false, follow: false } : undefined,
    openGraph: { title, description, url, siteName: "SmartManager", locale: ogLocale[locale], alternateLocale: locales.filter((l) => l !== locale).map((l) => ogLocale[l]), type: opts.type ?? "website", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export const orgJsonLd = () => ({
  "@context": "https://schema.org", "@type": "Organization", name: "SmartManager", url: env.siteUrl,
  logo: `${env.siteUrl}/icon.svg`, email: "support@smartmanager.me", telephone: "+216 27 67 97 97",
  address: { "@type": "PostalAddress", addressCountry: "TN" },
  description: "Software development company specializing in AI solutions, SaaS platforms and business applications.",
});
export const websiteJsonLd = () => ({ "@context": "https://schema.org", "@type": "WebSite", name: "SmartManager", url: env.siteUrl, inLanguage: locales });

export function JsonLd({ data }: { data: object }) {
  // JSON is generated server-side from trusted data; "<" is escaped to prevent script-breakout.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
