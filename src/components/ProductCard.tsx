import Link from "next/link";
import { Icon } from "./Icons";
import type { ProductView } from "@/lib/content";
import type { Dict } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

export type Cta = { label: string; href: string; external?: boolean; disabled?: boolean };

/** Single source of truth for the primary action of a product. */
export function primaryCta(p: ProductView, t: Dict, locale: Locale, hasCheckout: boolean): Cta {
  const L = (s: string) => `/${locale}${s}`;
  // Not-yet-available products get a WORKING action (never a dead, greyed-out button): the contact form opens with the subject prefilled.
  if (p.status === "coming_soon") return { label: t.common.notifyMe, href: L(`/contact?subject=${encodeURIComponent(`${t.common.notifyMe}: ${p.name}`)}`) };
  if (p.status === "unavailable") return { label: t.common.contactSales, href: L(`/contact?subject=${encodeURIComponent(p.name)}`) };
  switch (p.ctaMode) {
    case "visit": return p.externalUrl ? { label: t.common.visitProduct, href: p.externalUrl, external: true } : { label: t.common.learnMore, href: L(`/products/${p.slug}`) };
    case "checkout": return hasCheckout
      ? { label: p.pricingModel === "subscription" ? t.common.subscribe : t.common.buy, href: L(`/products/${p.slug}#pricing`) }
      : { label: t.common.contactSales, href: L("/contact") };
    case "download": return { label: t.common.download, href: L(`/products/${p.slug}#downloads`) };
    case "contact": return { label: t.common.contactSales, href: L("/contact") };
    default: return { label: t.common.learnMore, href: L(`/products/${p.slug}`) };
  }
}

export function StatusChip({ status, t }: { status: string; t: Dict }) {
  const cls = status === "available" ? "bg-emerald-50 text-emerald-700" : status === "beta" ? "bg-amber-50 text-amber-700" : status === "coming_soon" ? "bg-slate-100 text-slate-600" : "bg-rose-50 text-rose-700";
  return <span className={`chip ${cls}`}>{(t.catalog.availability as Record<string, string>)[status] ?? status}</span>;
}

export function ProductIcon({ p, size = "h-14 w-14" }: { p: Pick<ProductView, "icon" | "accent">; size?: string }) {
  return (
    <span className={`grid ${size} shrink-0 place-items-center rounded-2xl text-white shadow-md`} style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent}cc)` }}>
      <Icon name={p.icon} className="h-1/2 w-1/2" />
    </span>
  );
}

export default function ProductCard({ p, t, locale, hasCheckout = false }: { p: ProductView; t: Dict; locale: Locale; hasCheckout?: boolean }) {
  const cta = primaryCta(p, t, locale, hasCheckout);
  return (
    <article className="card flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-start gap-4">
        <ProductIcon p={p} />
        <div className="min-w-0">
          <h3 className="text-lg font-bold leading-snug text-navy">{p.name}</h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {p.category && <span className="chip bg-brand-100 text-brand">{p.category.name}</span>}
            <StatusChip status={p.status} t={t} />
          </div>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-ink-muted">{p.short}</p>
      {p.features.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-[13px] text-ink">
          {p.features.slice(0, 3).map((f) => <li key={f} className="flex gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600" />{f}</li>)}
        </ul>
      )}
      <div className="mt-auto pt-5">
        <p className="mb-3 text-xs font-medium text-ink-muted">{(t.catalog.models as Record<string, string>)[p.pricingModel]}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/${locale}/products/${p.slug}`} className="btn-outline btn-sm">{t.common.viewDetails}</Link>
          {cta.disabled ? (
            <span className="btn btn-sm cursor-not-allowed bg-slate-100 text-slate-500" aria-disabled="true">{cta.label}</span>
          ) : cta.external ? (
            <a href={cta.href} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">{cta.label}<Icon name="external" className="h-3.5 w-3.5" /></a>
          ) : (
            <Link href={cta.href} className="btn-primary btn-sm">{cta.label}</Link>
          )}
        </div>
      </div>
    </article>
  );
}
