"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Client component on purpose: a server not-found that calls headers() is rendered eagerly with every page and would make
// ALL public pages dynamic (uncacheable). The locale is read from the URL in the browser instead.
const TEXT = {
  en: { title: "Page not found", text: "The page you are looking for does not exist or has moved.", back: "Back to home" },
  fr: { title: "Page introuvable", text: "La page que vous recherchez n’existe pas ou a été déplacée.", back: "Retour à l’accueil" },
  ar: { title: "الصفحة غير موجودة", text: "الصفحة التي تبحث عنها غير موجودة أو تم نقلها.", back: "العودة إلى الرئيسية" },
} as const;

export default function NotFound() {
  const seg = (usePathname() ?? "").split("/")[1];
  const locale = (seg in TEXT ? seg : "en") as keyof typeof TEXT;
  const t = TEXT[locale];
  return (
    <section className="container-x py-24 text-center">
      <p className="text-6xl font-extrabold text-brand">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t.title}</h1>
      <p className="mt-2 text-ink-muted">{t.text}</p>
      <Link href={`/${locale}`} className="btn-primary mt-8">{t.back}</Link>
    </section>
  );
}
