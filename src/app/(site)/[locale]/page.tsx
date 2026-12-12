import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { HeroVisual, AgentMock, SampleNote } from "@/components/Mockups";
import ProductCard, { primaryCta, ProductIcon } from "@/components/ProductCard";
import { ArrowLink, SectionHead } from "@/components/Section";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { listProducts } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return buildMetadata({ locale, path: "", title: { absolute: t.meta.homeTitle } as any, description: t.meta.homeDescription });
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, products] = await Promise.all([getDict(locale), listProducts(locale)]);
  const L = (p: string) => `/${locale}${p}`;
  const featured = products.find((p) => p.featured) ?? products[0];
  const fcta = featured ? primaryCta(featured, t, locale, false) : null;
  const sols = [
    { k: "ai", icon: "bot", href: L("/ai-solutions"), ...t.home.sol.ai },
    { k: "saas", icon: "cloud", href: L("/saas-solutions"), ...t.home.sol.saas },
    { k: "apps", icon: "layers", href: L("/products?category=applications"), ...t.home.sol.apps },
  ];
  const whyIcons = ["bulb", "layers", "rocket", "shield", "refresh"];

  return (
    <>
      {/* 1. Hero */}
      <section className="hero-bg overflow-hidden text-white">
        <div className="container-x grid items-center gap-12 py-14 lg:grid-cols-[1fr_1.1fr] lg:py-20">
          <div>
            <span className="inline-flex rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1 text-xs font-semibold text-cyan">{t.home.badge}</span>
            <h1 className="mt-5 text-balance text-4xl font-extrabold leading-[1.1] !text-white sm:text-5xl lg:text-[3.4rem]">
              {t.home.title1} <span className="bg-gradient-to-r from-brand to-cyan bg-clip-text text-transparent">{t.home.title2}</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">{t.home.desc}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={L("/products")} className="btn-primary">{t.common.exploreProducts}<Icon name="arrow" className="h-4 w-4 rtl:rotate-180" /></Link>
              <Link href={L("/ai-solutions")} className="btn-white">{t.common.discoverAI}</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
              {t.home.chips.map((c) => <li key={c} className="flex items-center gap-2"><Icon name="check" className="h-4 w-4 text-cyan" />{c}</li>)}
            </ul>
          </div>
          <div className="sm:pb-24"><HeroVisual t={t.mock} locale={locale} /></div>
        </div>
      </section>

      {/* 2. Solutions */}
      <section className="bg-brand-50/60 py-16 sm:py-20">
        <div className="container-x">
          <SectionHead eyebrow={t.home.solutionsEyebrow} title={`${t.home.solutionsTitle} ${t.home.solutionsTitle2}`} />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {sols.map((s) => (
              <div key={s.k} className="card flex flex-col p-6">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-100 text-brand"><Icon name={s.icon} className="h-6 w-6" /></span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-ink-muted">{s.text}</p>
                <div className="mt-4"><ArrowLink href={s.href}>{s.cta}</ArrowLink></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Featured product */}
      {featured && (
        <section className="hero-bg overflow-hidden py-16 text-white sm:py-24">
          <div className="container-x grid items-center gap-14 lg:grid-cols-2">
            <div>
              <span className="eyebrow !bg-white/10 !text-cyan">{t.home.featuredEyebrow}</span>
              <div className="mt-4 flex items-center gap-4"><ProductIcon p={featured} size="h-14 w-14" /><h2 className="text-3xl font-extrabold !text-white sm:text-4xl">{featured.name}</h2></div>
              <p className="mt-4 text-lg font-medium text-cyan">{featured.tagline}</p>
              <p className="mt-3 max-w-xl text-slate-300">{featured.short}</p>
              <ul className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {featured.features.map((f) => <li key={f} className="flex items-center gap-2.5 text-sm text-slate-200"><Icon name="check" className="h-4 w-4 shrink-0 text-cyan" />{f}</li>)}
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={L(`/products/${featured.slug}`)} className="btn-primary">{t.home.featuredCta}<Icon name="arrow" className="h-4 w-4 rtl:rotate-180" /></Link>
                {fcta && !fcta.disabled && fcta.external && <a href={fcta.href} target="_blank" rel="noopener noreferrer" className="btn-ghost-dark">{fcta.label}<Icon name="external" className="h-4 w-4" /></a>}
              </div>
            </div>
            <div className="sm:pb-24"><AgentMock t={t.mock} locale={locale} /></div>
          </div>
        </section>
      )}

      {/* 4. Explore products */}
      <section className="py-16 sm:py-24">
        <div className="container-x">
          <SectionHead eyebrow={t.home.exploreEyebrow} title={t.home.exploreTitle} sub={t.home.exploreText} />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.slice(0, 6).map((p) => <ProductCard key={p.id} p={p} t={t} locale={locale} />)}
          </div>
          <div className="mt-10 text-center"><Link href={L("/products")} className="btn-outline">{t.home.viewAll}</Link></div>
        </div>
      </section>

      {/* 5. Why SmartManager */}
      <section className="bg-surface py-16 sm:py-24">
        <div className="container-x">
          <SectionHead eyebrow={t.home.whyEyebrow} title={t.home.whyTitle} />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {t.home.why.map((w, i) => (
              <div key={w.title} className="card p-5">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy text-cyan"><Icon name={whyIcons[i]} className="h-5 w-5" /></span>
                <h3 className="mt-4 text-base font-bold">{w.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-muted">{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. CTA */}
      <section className="hero-bg py-16 text-center text-white">
        <div className="container-x">
          <h2 className="mx-auto max-w-2xl text-balance text-3xl font-extrabold !text-white sm:text-4xl">{t.home.ctaTitle}</h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-300">{t.home.ctaText}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={L("/products")} className="btn-primary">{t.home.ctaPrimary}</Link>
            <Link href={L("/contact")} className="btn-ghost-dark">{t.home.ctaSecondary}</Link>
          </div>
          <SampleNote t={t.mock} dark />
        </div>
      </section>
    </>
  );
}
