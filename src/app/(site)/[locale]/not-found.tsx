import Link from "next/link";
import { headers } from "next/headers";
import { getDict } from "@/lib/i18n";
import { isLocale, defaultLocale } from "@/lib/i18n/config";

export default async function NotFound() {
  const h = await headers();
  const seg = (h.get("x-pathname") ?? "").split("/")[1];
  const locale = isLocale(seg) ? seg : defaultLocale;
  const t = await getDict(locale);
  return (
    <section className="container-x py-24 text-center">
      <p className="text-6xl font-extrabold text-brand">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t.common.notFoundTitle}</h1>
      <p className="mt-2 text-ink-muted">{t.common.notFoundText}</p>
      <Link href={`/${locale}`} className="btn-primary mt-8">{t.common.backHome}</Link>
    </section>
  );
}
