import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { AgentMock } from "@/components/Mockups";
import ProductCard, { primaryCta, ProductIcon } from "@/components/ProductCard";
import { PageHero, SectionHead } from "@/components/Section";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { listProducts } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return buildMetadata({ locale, path: "/ai-solutions", title: `${t.ai.title} | SmartManager`, description: t.ai.text });
}

export default async function AiSolutions({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, all] = await Promise.all([getDict(locale), listProducts(locale)]);
  const ai = all.filter((p) => p.type === "ai" || p.category?.slug === "ai-solutions");
  const featured = ai.find((p) => p.featured) ?? ai[0];
  const icons = ["chat", "mic", "cart", "bolt", "headset", "bulb", "chart"];
  const cta = featured ? primaryCta(featured, t, locale, false) : null;
  return (
    <>
      <PageHero eyebrow={t.ai.eyebrow} title={t.ai.title} text={t.ai.text} />
      {featured && (
        <section className="container-x grid items-center gap-12 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <span className="eyebrow">{t.ai.featured}</span>
            <div className="mt-4 flex items-center gap-4"><ProductIcon p={featured} /><h2 className="text-3xl font-extrabold">{featured.name}</h2></div>
            <p className="mt-4 text-lg font-medium text-brand">{featured.tagline}</p>
            <p className="mt-3 text-ink-muted">{featured.short}</p>
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">{featured.features.map((f) => <li key={f} className="flex items-center gap-2 text-sm"><Icon name="check" className="h-4 w-4 text-cyan-600" />{f}</li>)}</ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={`/${locale}/products/${featured.slug}`} className="btn-primary">{t.home.featuredCta}</Link>
              {cta && !cta.disabled && cta.external && <a href={cta.href} target="_blank" rel="noopener noreferrer" className="btn-outline">{cta.label}<Icon name="external" className="h-4 w-4" /></a>}
            </div>
          </div>
          <div className="sm:pb-24"><AgentMock t={t.mock} locale={locale} /></div>
        </section>
      )}
      <section className="bg-surface py-14 sm:py-20"><div className="container-x">
        <SectionHead title={t.ai.title} sub={t.ai.text} />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {t.ai.capabilities.map((c, i) => (
            <div key={c.title} className="card p-6"><span className="grid h-11 w-11 place-items-center rounded-xl bg-navy text-cyan"><Icon name={icons[i]} /></span><h3 className="mt-4 font-bold">{c.title}</h3><p className="mt-2 text-sm leading-6 text-ink-muted">{c.text}</p></div>
          ))}
        </div>
      </div></section>
      <section className="container-x py-14 sm:py-20">
        <SectionHead title={t.ai.productsTitle} />
        {ai.length ? <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{ai.map((p) => <ProductCard key={p.id} p={p} t={t} locale={locale} />)}</div> : <p className="mt-8 text-center text-ink-muted">{t.ai.noProducts}</p>}
      </section>
    </>
  );
}
