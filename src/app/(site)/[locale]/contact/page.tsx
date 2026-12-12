import { turnstileEnabled, turnstileSiteKey } from "@/lib/turnstile";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ContactForm from "@/components/ContactForm";
import { Icon } from "@/components/Icons";
import { PageHero } from "@/components/Section";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { getContact } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return buildMetadata({ locale, path: "/contact", title: `${t.contact.title} | SmartManager`, description: t.contact.text });
}

export default async function Contact({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, c] = await Promise.all([getDict(locale), getContact()]);
  const rows = [
    { icon: "headset", label: t.contact.support, value: c.supportEmail, href: `mailto:${c.supportEmail}` },
    { icon: "mail", label: t.contact.business, value: c.businessEmail, href: `mailto:${c.businessEmail}` },
    { icon: "phone", label: t.contact.phone, value: c.phone, href: `tel:${c.phone.replace(/\s/g, "")}`, ltr: true },
    { icon: "pin", label: t.contact.location, value: t.contact.locationValue },
  ];
  return (
    <>
      <PageHero title={t.contact.title} text={t.contact.text} />
      <section className="container-x grid gap-8 py-12 lg:grid-cols-[1.5fr_1fr] lg:py-16">
        <ContactForm locale={locale} t={{ ...t.contact, errors: t.contact.errors }} turnstileKey={turnstileEnabled() ? turnstileSiteKey() : ""} />
        <div className="space-y-4">
          {rows.map((r) => (
            <div key={r.label} className="card flex items-center gap-4 p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand"><Icon name={r.icon} /></span>
              <div className="min-w-0"><p className="text-xs font-semibold uppercase text-ink-muted">{r.label}</p>
                {r.href ? <a href={r.href} dir={r.ltr ? "ltr" : undefined} className="break-all font-medium text-navy hover:text-brand">{r.value}</a> : <p className="font-medium text-navy">{r.value}</p>}</div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
