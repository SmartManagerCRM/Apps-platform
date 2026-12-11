import Link from "next/link";
import { Logo } from "./Logo";
import { Icon } from "./Icons";
import type { Dict } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { ContactInfo } from "@/lib/content";

export default function Footer({ locale, t, contact }: { locale: Locale; t: Dict["footer"]; contact: ContactInfo }) {
  const L = (p: string) => `/${locale}${p}`;
  const head = "mb-4 text-sm font-semibold uppercase tracking-wider text-white";
  const lnk = "text-sm text-slate-300 transition hover:text-white";
  return (
    <footer className="bg-navy text-slate-300" aria-label="Footer">
      <div className="container-x py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.3fr_1fr_1fr_1fr]">
          <div>
            <div className="inline-block rounded-2xl bg-white px-4 py-3">
              <Logo light={false} className="[&_span]:!text-navy" />
              <span className="mt-1 block rounded-md bg-emerald-700/90 px-2 py-0.5 text-center text-[10px] font-semibold text-white">{t.badge}</span>
            </div>
            <p className="mt-5 max-w-xs text-sm leading-6 text-slate-300">{t.desc}</p>
          </div>
          <div>
            <h2 className={head}>{t.contact}</h2>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-3"><Icon name="mail" className="h-4 w-4 shrink-0 text-cyan" /><a className={lnk} href={`mailto:${contact.supportEmail}`}>{contact.supportEmail}</a></li>
              <li className="flex items-center gap-3"><Icon name="mail" className="h-4 w-4 shrink-0 text-cyan" /><a className={lnk} href={`mailto:${contact.businessEmail}`}>{contact.businessEmail}</a></li>
              <li className="flex items-center gap-3"><Icon name="phone" className="h-4 w-4 shrink-0 text-cyan" /><a className={lnk} dir="ltr" href={`tel:${contact.phone.replace(/\s/g, "")}`}>{contact.phone}</a></li>
              <li className="flex items-center gap-3"><Icon name="pin" className="h-4 w-4 shrink-0 text-cyan" /><span>{contact.location}</span></li>
            </ul>
          </div>
          <div>
            <h2 className={head}>{t.company}</h2>
            <ul className="space-y-3">
              <li><Link className={lnk} href={L("/about")}>{t.about}</Link></li>
              <li><Link className={lnk} href={L("/contact")}>{t.contactUs}</Link></li>
              <li><Link className={lnk} href={L("/faq")}>{t.faq}</Link></li>
            </ul>
          </div>
          <div>
            <h2 className={head}>{t.products}</h2>
            <ul className="space-y-3">
              <li><Link className={lnk} href={L("/ai-solutions")}>{t.ai}</Link></li>
              <li><Link className={lnk} href={L("/saas-solutions")}>{t.saas}</Link></li>
              <li><Link className={lnk} href={L("/products?category=applications")}>{t.apps}</Link></li>
            </ul>
          </div>
          <div>
            <h2 className={head}>{t.legal}</h2>
            <ul className="space-y-3">
              <li><Link className={lnk} href={L("/terms")}>{t.terms}</Link></li>
              <li><Link className={lnk} href={L("/refund-policy")}>{t.refund}</Link></li>
              <li><Link className={lnk} href={L("/privacy")}>{t.privacy}</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 border-t border-white/10 pt-6 text-sm text-slate-400">{t.rights}</div>
      </div>
    </footer>
  );
}
