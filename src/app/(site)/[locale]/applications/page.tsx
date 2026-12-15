import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { primaryCta, CtaLink, ProductIcon, StatusChip } from "@/components/ProductCard";
import { PageHero } from "@/components/Section";
import { labelsFromDict, priceSummary } from "@/lib/pricing";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { getMedia, getPlans, listProducts } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return buildMetadata({ locale, path: "/applications", title: `${t.appsPage.title} | SmartManager`, description: t.appsPage.text });
}

export default async function Applications({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, all] = await Promise.all([getDict(locale), listProducts(locale)]);
  const apps = all.filter((p) => p.category?.slug === "applications");
  const extra = await Promise.all(apps.map(async (p) => ({ shots: (await getMedia(p.id, locale)).filter((m) => m.kind === "screenshot").slice(0, 2), plans: await getPlans(p.id, locale) })));
  return (
    <>
      <PageHero eyebrow={t.appsPage.eyebrow} title={t.appsPage.title} text={t.appsPage.text} />
      <section className="container-x space-y-8 py-12 lg:py-16">
        {apps.length === 0 && <p className="text-center text-ink-muted">{t.appsPage.noProducts}</p>}
        {apps.map((p, i) => {
          const cta = primaryCta(p, t, locale, extra[i].plans.some((x) => x.checkoutUrl && x.providerEnabled));
          return (
            <article key={p.id} className="card grid gap-8 p-6 lg:grid-cols-[1.2fr_1fr] lg:p-8">
              <div>
                <div className="flex items-center gap-4"><ProductIcon p={p} /><div><h2 className="text-2xl font-bold">{p.name}</h2><div className="mt-1.5"><StatusChip status={p.status} t={t} /></div></div></div>
                <p className="mt-4 text-ink-muted">{p.short}</p>
                {(() => { const sum = priceSummary(p.pricingModel, p.prices, locale, labelsFromDict(t as any)); return sum ? <p className="mt-3 text-lg font-bold text-navy">{sum}</p> : null; })()}
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">{p.features.map((f) => <li key={f} className="flex items-center gap-2 text-sm"><Icon name="check" className="h-4 w-4 text-cyan-600" />{f}</li>)}</ul>
                {p.targets.length > 0 && <p className="mt-4 text-sm"><span className="font-semibold">{t.appsPage.targetFor}:</span> {p.targets.join(" · ")}</p>}
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href={`/${locale}/products/${p.slug}`} className="btn-outline btn-sm">{t.common.viewDetails}</Link>
                  <Link href={`/${locale}/products/${p.slug}#pricing`} className="btn-outline btn-sm">{t.appsPage.pricingLink}</Link>
                  <CtaLink cta={cta} className="btn-primary btn-sm" />
                </div>
              </div>
              <div className="grid content-start gap-3">
                {extra[i].shots.length ? extra[i].shots.map((s) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={s.id} src={s.url} alt={s.alt} loading="lazy" className="w-full rounded-xl border border-slate-200" />)
                  : <p className="grid min-h-40 place-items-center rounded-xl bg-surface p-6 text-center text-sm text-ink-muted">{t.product.noScreens}</p>}
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
