import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Markdown from "@/components/Markdown";
import { PageHero } from "@/components/Section";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { getPage } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const pg = await getPage("about", locale);
  return buildMetadata({ locale, path: "/about", title: pg?.seoTitle ?? "About | SmartManager", description: pg?.seoDescription ?? "" });
}

export default async function About({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, pg] = await Promise.all([getDict(locale), getPage("about", locale)]);
  if (!pg) notFound();
  const [lead, ...rest] = pg.body.split("\n\n## ");
  return (
    <>
      <PageHero eyebrow={t.about.eyebrow} title={pg.title} text={lead} />
      <section className="container-x max-w-3xl py-12 lg:py-16"><Markdown source={rest.length ? "## " + rest.join("\n\n## ") : ""} /></section>
    </>
  );
}
