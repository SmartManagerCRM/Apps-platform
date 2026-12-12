import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Markdown from "@/components/Markdown";
import { PageHero } from "@/components/Section";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { getPage, listLegalSlugs } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";

type P = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const pg = await getPage(slug, locale);
  if (!pg || pg.kind === "about") return {};
  return buildMetadata({ locale, path: `/${slug}`, title: pg.seoTitle ?? `${pg.title} | SmartManager`, description: pg.seoDescription ?? pg.title });
}

/** Serves legal pages (/terms, /privacy, /refund-policy, …) and custom pages managed in the admin dashboard. */
export async function generateStaticParams() { return []; }

export default async function PageBySlug({ params }: P) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const [t, pg, legal] = await Promise.all([getDict(locale), getPage(slug, locale), listLegalSlugs()]);
  if (!pg || pg.kind === "about") notFound();
  const names = t.legal.pages as Record<string, string>;
  return (
    <>
      <PageHero title={pg.title} />
      <section className="container-x max-w-3xl py-12 lg:py-16">
        {pg.kind === "legal" && pg.needsConfirmation && <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t.legal.confirm}</p>}
        <Markdown source={pg.body} />
        <p className="mt-8 text-xs text-ink-muted">{t.common.lastUpdated}: {new Date(pg.updatedAt).toISOString().slice(0, 10)}</p>
        {pg.kind === "legal" && (
          <nav className="mt-10 border-t border-slate-200 pt-6" aria-label={t.legal.related}>
            <h2 className="mb-3 text-sm font-semibold uppercase text-ink-muted">{t.legal.related}</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">{legal.filter((s) => s !== slug).map((s) => <li key={s}><Link className="text-brand hover:underline" href={`/${locale}/${s}`}>{names[s] ?? s}</Link></li>)}</ul>
          </nav>
        )}
      </section>
    </>
  );
}
