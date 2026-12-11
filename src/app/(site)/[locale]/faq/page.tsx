import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { PageHero } from "@/components/Section";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { listFaqs } from "@/lib/content";
import { buildMetadata, JsonLd } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getDict(locale);
  return buildMetadata({ locale, path: "/faq", title: `${t.faq.title} | SmartManager`, description: t.faq.text });
}

export default async function Faq({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [t, faqs] = await Promise.all([getDict(locale), listFaqs(locale)]);
  const topics = Object.keys(t.faq.topics);
  const grouped = [...topics, ...new Set(faqs.map((f) => f.topic).filter((x) => !topics.includes(x)))].map((k) => ({ key: k, items: faqs.filter((f) => f.topic === k) })).filter((g) => g.items.length);
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  return (
    <>
      <JsonLd data={ld} />
      <PageHero title={t.faq.title} text={t.faq.text} />
      <section className="container-x max-w-4xl py-12 lg:py-16">
        {grouped.length === 0 && <p className="text-center text-ink-muted">{t.faq.empty}</p>}
        {grouped.map((g) => (
          <div key={g.key} className="mb-10">
            <h2 className="mb-4 text-xl font-bold">{(t.faq.topics as Record<string, string>)[g.key] ?? g.key}</h2>
            <div className="space-y-3">{g.items.map((f) => (
              <details key={f.id} className="card group p-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-navy">{f.q}<Icon name="chevron" className="h-4 w-4 shrink-0 transition group-open:rotate-180" /></summary><p className="mt-3 text-sm leading-7 text-ink-muted">{f.a}</p></details>
            ))}</div>
          </div>
        ))}
      </section>
    </>
  );
}
