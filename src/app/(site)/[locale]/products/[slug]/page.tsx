import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { pageCta, CtaLink, ProductIcon, StatusChip } from "@/components/ProductCard";
import { labelsFromDict, priceSummary, resolvePricingUrl, trialText } from "@/lib/pricing";
import ProductCard from "@/components/ProductCard";
import { SectionHead } from "@/components/Section";
import { AgentMock } from "@/components/Mockups";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { getMedia, getPlans, getProduct, listProducts, type PlanView } from "@/lib/content";
import { listProductDownloads, formatBytes } from "@/lib/downloads";
import { buildMetadata, JsonLd } from "@/lib/seo";
import { env } from "@/lib/env";

type P = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const p = await getProduct(slug, locale);
  if (!p) return {};
  return buildMetadata({ locale, path: `/products/${slug}`, title: p.seoTitle || `${p.name} | SmartManager`, description: p.seoDescription || p.short });
}

const money = (locale: string, amount: number, currency: string) =>
  new Intl.NumberFormat(locale === "ar" ? "ar-u-nu-latn" : locale, { style: "currency", currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);

export async function generateStaticParams() { return []; }

export default async function ProductPage({ params }: P) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const p = await getProduct(slug, locale);
  if (!p) notFound();
  const [t, plans, media, downloads, all] = await Promise.all([getDict(locale), getPlans(p.id, locale), getMedia(p.id, locale), listProductDownloads(p.id, locale), listProducts(locale)]);
  const L = (s: string) => `/${locale}${s}`;
  const canCheckout = (pl: PlanView) => !!pl.checkoutUrl && pl.providerEnabled;
  const cta = pageCta(p, t, locale, plans.some(canCheckout));
  const summary = priceSummary(p.pricingModel, p.prices, locale, labelsFromDict(t as any));
  // For download products the external URL is the FILE, not a website: it must not also show as a "live product" / "own platform" link.
  const siteUrl = p.ctaMode === "download" || !p.externalUrl || !/^https:\/\//i.test(p.externalUrl) ? null : p.externalUrl;
  // A live product the visitor can download right now: say so, show its price and license model, never send them to support.
  const liveDownload = p.ctaMode === "download" && (p.status === "available" || p.status === "beta") && !!cta.download || (p.ctaMode === "download" && (p.status === "available" || p.status === "beta") && p.downloadCount > 0);
  const trial = p.trialDays && p.trialDays > 0 && p.pricingModel !== "free" ? trialText(p.trialDays, locale) : null;
  // The independent product website's own pricing page (e.g. AI Agent, Clinic): the Pricing button goes there.
  const pricingHref = resolvePricingUrl(p.pricingUrl, locale);
  const modelLabel = (t.catalog.models as Record<string, string>)[p.pricingModel];
  const shots = media.filter((m) => m.kind === "screenshot");
  const demo = media.find((m) => m.kind === "demo-video");
  const intervalLabel = (pl: PlanView) => ({ month: t.product.perMonth, year: t.product.perYear, one_time: t.product.oneTime, lifetime: t.product.lifetime })[pl.interval];

  const jsonLd = {
    "@context": "https://schema.org", "@type": "SoftwareApplication", name: p.name, description: p.short, url: `${env.siteUrl}/${locale}/products/${p.slug}`,
    applicationCategory: "BusinessApplication", operatingSystem: "Web", inLanguage: locale,
    ...(p.pricingModel === "free" ? { offers: { "@type": "Offer", price: 0, priceCurrency: "USD", availability: "https://schema.org/InStock" } } : plans.some((x) => x.price != null) ? { offers: plans.filter((x) => x.price != null).map((x) => ({ "@type": "Offer", price: x.price, priceCurrency: x.currency, name: x.name })) } : {}),
  };
  const breadcrumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: t.nav.products, item: `${env.siteUrl}/${locale}/products` },
    { "@type": "ListItem", position: 2, name: p.name, item: `${env.siteUrl}/${locale}/products/${p.slug}` }] };
  const faqLd = p.faq.length ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: p.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) } : null;

  const Block = ({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) => (
    <section id={id} className="scroll-mt-24 py-8"><h2 className="mb-5 text-2xl font-bold">{title}</h2>{children}</section>
  );

  return (
    <>
      <JsonLd data={jsonLd} /><JsonLd data={breadcrumb} />{faqLd && <JsonLd data={faqLd} />}
      <section className="hero-bg text-white">
        <div className="container-x py-10 sm:py-14">
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-slate-300">
            <Link href={L("/products")} className="hover:text-white">{t.product.breadcrumbProducts}</Link><span aria-hidden>/</span><span className="text-white">{p.name}</span>
          </nav>
          <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {p.category && <span className="chip bg-white/10 text-cyan">{p.category.name}</span>}
                <StatusChip status={p.status} t={t} />
              </div>
              <div className="mt-4 flex items-center gap-4"><ProductIcon p={p} /><h1 className="text-3xl font-extrabold !text-white sm:text-5xl">{p.name}</h1></div>
              <p className="mt-5 text-xl font-semibold text-cyan">{p.tagline}</p>
              <p className="mt-3 max-w-xl text-slate-300">{p.short}</p>
              {summary && <p className="mt-4 text-xl font-bold text-white">{summary}</p>}
              {trial && <p className="mt-2 text-sm font-semibold text-cyan">{trial}</p>}
              <div className="mt-7 flex flex-wrap gap-3">
                <CtaLink cta={cta} className="btn-primary" />
                {pricingHref
                  ? <a href={pricingHref} target="_blank" rel="noopener noreferrer" className="btn-ghost-dark">{t.product.pricing}<Icon name="external" className="h-4 w-4" /></a>
                  : <a href="#pricing" className="btn-ghost-dark">{t.product.pricing}</a>}
              </div>
              {siteUrl && <p className="mt-5 flex max-w-xl items-start gap-2 text-sm text-slate-300"><Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-cyan" />{t.product.independent}</p>}
            </div>
            <div className="pb-8">{shots[0] ? (
              <a href={shots[0].url} target="_blank" rel="noopener noreferrer" aria-label={shots[0].alt || p.name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shots[0].url} alt={shots[0].alt || p.name} fetchPriority="high" decoding="async" className="mx-auto max-h-72 w-auto max-w-full rounded-2xl border border-white/10 object-contain shadow-card sm:max-h-80" />
              </a>
            ) : p.type === "ai" || p.type === "saas" ? <AgentMock t={t.mock} /> : null}</div>
          </div>
        </div>
      </section>

      <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 divide-y divide-slate-100">
          <Block title={t.product.overview}>{p.description.split("\n\n").map((para, i) => <p key={i} className="mb-3 leading-7 text-ink">{para}</p>)}</Block>

          <Block id="screenshots" title={t.product.screenshots}>
            {shots.length ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{shots.map((s, i) => (
                <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.alt || `${p.name} ${i + 1}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.url} alt={s.alt || `${p.name} — ${i + 1}`} loading="lazy" decoding="async" className="h-40 w-full rounded-xl border border-slate-200 bg-surface object-contain shadow-card transition hover:shadow-lg sm:h-48" />
                </a>
              ))}</div>
            ) : <p className="rounded-2xl bg-surface p-6 text-sm text-ink-muted">{t.product.noScreens}</p>}
          </Block>

          {(demo || siteUrl) && (
            <Block title={t.product.demo}>
              {demo && /\.(mp4|webm)(\?|$)/i.test(demo.url) ? <video src={demo.url} controls preload="none" className="w-full rounded-2xl" /> : null}
              {(demo && !/\.(mp4|webm)(\?|$)/i.test(demo.url)) ? <a href={demo.url} target="_blank" rel="noopener noreferrer" className="btn-outline">{t.product.openDemo}<Icon name="external" className="h-4 w-4" /></a> : null}
              {!demo && siteUrl && p.status !== "coming_soon" && <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="btn-outline">{t.product.openDemo}<Icon name="external" className="h-4 w-4" /></a>}
            </Block>
          )}

          {p.features.length > 0 && <Block title={t.product.features}><ul className="grid gap-3 sm:grid-cols-2">{p.features.map((f) => <li key={f} className="card flex items-center gap-3 p-4 text-sm font-medium"><span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-100 text-brand"><Icon name="check" className="h-4 w-4" /></span>{f}</li>)}</ul></Block>}
          {p.benefits.length > 0 && <Block title={t.product.benefits}><ul className="space-y-2">{p.benefits.map((b) => <li key={b} className="flex gap-3"><Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-cyan-600" />{b}</li>)}</ul></Block>}
          {p.how.length > 0 && <Block title={t.product.how}><ol className="grid gap-4 sm:grid-cols-3">{p.how.map((s, i) => <li key={i} className="card p-5"><span className="text-xs font-semibold uppercase text-brand">{t.product.step} {i + 1}</span><h3 className="mt-1 font-bold">{s.title}</h3><p className="mt-1 text-sm text-ink-muted">{s.text}</p></li>)}</ol></Block>}
          {p.targets.length > 0 && <Block title={t.product.targets}><div className="flex flex-wrap gap-2">{p.targets.map((x) => <span key={x} className="chip bg-surface px-3 py-1.5 text-sm text-navy">{x}</span>)}</div></Block>}
          {p.tech.length > 0 && <Block title={t.product.tech}><ul className="list-disc space-y-1.5 ps-5 text-sm">{p.tech.map((x) => <li key={x}>{x}</li>)}</ul></Block>}

          {downloads.length > 0 && (
            <Block id="downloads" title={t.product.downloads}>
              {downloads.map((d) => (
                <div key={d.id} className="mb-4">
                  <h3 className="font-semibold">{d.title} {d.access !== "public" && <span className="chip ms-1 bg-amber-50 text-amber-700">{d.access === "purchase" ? t.catalog.models.one_time : "License"}</span>}</h3>
                  {d.description && <p className="text-sm text-ink-muted">{d.description}</p>}
                  <div className="table-wrap mt-3"><table><thead><tr><th>{t.account.cols.version}</th><th>{t.account.cols.os}</th><th>{t.account.cols.released}</th><th>{t.account.cols.minimum}</th><th /></tr></thead><tbody>
                    {d.versions.map((v) => (
                      <tr key={v.id}><td dir="ltr" className="text-start font-medium">{v.version}{v.size ? <span className="ms-2 text-xs text-ink-muted">{formatBytes(v.size)}</span> : null}</td>
                        <td>{(t.os as Record<string, string>)[v.os]}</td><td dir="ltr" className="text-start">{v.releaseDate}</td><td>{v.minOs ?? "—"}</td>
                        <td className="text-end"><a href={`/api/download/${v.id}`} className="btn-primary btn-sm" rel="nofollow"><Icon name="download" className="h-4 w-4" />{t.common.download}</a></td></tr>
                    ))}</tbody></table></div>
                </div>
              ))}
            </Block>
          )}

          <Block id="pricing" title={t.product.pricing}>
            {trial && !liveDownload && <p className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800"><Icon name="check" className="h-4 w-4" />{trial}</p>}
            {liveDownload && (
              <div className="mb-4 card flex flex-col items-start gap-4 border-emerald-200 bg-emerald-50/50 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 text-lg font-bold text-emerald-800"><Icon name="download" className="h-5 w-5" />{t.product.availableDownload}</p>
                  <p className="text-sm text-ink-muted">{t.product.downloadNow}</p>
                  {trial && <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800"><Icon name="check" className="h-4 w-4" />{trial}</p>}
                  <p className="pt-1 text-sm"><span className="text-ink-muted">{t.product.licenseModel}: </span><span className="font-semibold text-navy">{modelLabel}</span>
                    {summary && summary !== modelLabel && <><span className="mx-2 text-ink-muted">·</span><span className="text-ink-muted">{t.product.priceLabel}: </span><span className="font-semibold text-navy">{summary}</span></>}</p>
                </div>
                <CtaLink cta={cta} className="btn-primary shrink-0" />
              </div>
            )}
            {plans.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {plans.map((pl) => (
                  <div key={pl.id} className="card flex flex-col p-6">
                    <h3 className="text-lg font-bold">{pl.name}</h3>
                    <p className="mt-3 text-3xl font-extrabold text-navy">{pl.price != null ? money(locale, pl.price, pl.currency) : "—"} <span className="text-sm font-medium text-ink-muted">{intervalLabel(pl)}</span></p>
                    {pl.description && <p className="mt-2 text-sm text-ink-muted">{pl.description}</p>}
                    <ul className="mt-4 flex-1 space-y-2 text-sm">{pl.features.map((f) => <li key={f} className="flex gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600" />{f}</li>)}</ul>
                    {canCheckout(pl) ? (
                      <form method="post" action={`/api/checkout/${pl.id}`} className="mt-5"><input type="hidden" name="locale" value={locale} />
                        <button className="btn-primary w-full">{p.pricingModel === "subscription" || pl.interval === "month" || pl.interval === "year" ? t.common.subscribe : t.common.buy}</button></form>
                    ) : <div className="mt-5"><CtaLink cta={cta} className="btn-primary w-full" /></div>}
                  </div>
                ))}
              </div>
            ) : liveDownload ? null : pricingHref ? (
              <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-ink-muted">{t.product.pricingOnSite}</p>
                <a href={pricingHref} target="_blank" rel="noopener noreferrer" className="btn-primary shrink-0">{t.product.viewPricing}<Icon name="external" className="h-4 w-4" /></a>
              </div>
            ) : p.pricingModel === "free" ? (
              <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-3xl font-extrabold text-navy">{t.catalog.models.free}</p>
                <CtaLink cta={cta} className="btn-primary shrink-0" />
              </div>
            ) : p.pricingModel === "contact" ? (
              <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-lg font-semibold text-navy">{t.catalog.models.contact}</p>
                <Link href={L("/contact")} className="btn-primary shrink-0">{t.product.priceTbdCta}</Link>
              </div>
            ) : (
              <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-ink-muted">{t.product.priceTbd}</p>
                <Link href={L("/contact")} className="btn-primary shrink-0">{t.product.priceTbdCta}</Link>
              </div>
            )}
          </Block>

          {p.faq.length > 0 && (
            <Block title={t.product.faq}>
              <div className="space-y-3">{p.faq.map((f) => (
                <details key={f.q} className="card group p-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-navy">{f.q}<Icon name="chevron" className="h-4 w-4 shrink-0 transition group-open:rotate-180" /></summary><p className="mt-3 text-sm leading-6 text-ink-muted">{f.a}</p></details>
              ))}</div>
            </Block>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card space-y-4 p-5 text-sm">
            <div><p className="text-xs font-semibold uppercase text-ink-muted">{t.product.statusLabel}</p><div className="mt-1"><StatusChip status={p.status} t={t} /></div></div>
            {p.category && <div><p className="text-xs font-semibold uppercase text-ink-muted">{t.product.categoryLabel}</p><p className="mt-1 font-medium">{p.category.name}</p></div>}
            <div><p className="text-xs font-semibold uppercase text-ink-muted">{t.catalog.type}</p><p className="mt-1 font-medium">{(t.catalog.types as Record<string, string>)[p.type]}</p></div>
            <div><p className="text-xs font-semibold uppercase text-ink-muted">{t.product.pricingModel}</p><p className="mt-1 font-medium">{(t.catalog.models as Record<string, string>)[p.pricingModel]}</p>{summary && summary !== (t.catalog.models as Record<string, string>)[p.pricingModel] && <p className="mt-1 text-sm font-semibold text-navy">{summary}</p>}</div>
            <CtaLink cta={cta} className="btn-primary w-full" />
          </div>
        </aside>
      </div>

      <section className="bg-surface py-14"><div className="container-x">
        <SectionHead title={t.product.relatedProducts} />
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{all.filter((x) => x.id !== p.id).slice(0, 3).map((x) => <ProductCard key={x.id} p={x} t={t} locale={locale} />)}</div>
      </div></section>
    </>
  );
}
