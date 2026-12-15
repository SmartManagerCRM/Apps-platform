"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo } from "./Logo";
import { Icon } from "./Icons";
import { locales, localeNames, type Locale } from "@/lib/i18n/config";

export type HeaderLabels = {
  home: string; products: string; ai: string; saas: string; about: string; signIn: string; getStarted: string;
  language: string; menu: string; close: string; allProducts: string; applications: string; account: string; skip: string;
};

function swapLocale(path: string, to: Locale) {
  const parts = path.split("/");
  parts[1] = to;
  return parts.join("/") || `/${to}`;
}

export default function Header({ locale, t }: { locale: Locale; t: HeaderLabels }) {
  const path = usePathname() || `/${locale}`;
  const [open, setOpen] = useState(false);
  const [dd, setDd] = useState<"products" | "lang" | null>(null);
  const [me, setMe] = useState<{ name: string } | null>(null);
  const ref = useRef<HTMLElement>(null);
  const L = (p: string) => `/${locale}${p}`;

  useEffect(() => { setOpen(false); setDd(null); }, [path]);
  useEffect(() => {
    fetch("/api/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => setMe(d?.user ?? null)).catch(() => {});
  }, []);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setDd(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setDd(null); setOpen(false); } };
    document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, []);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);

  const isActive = (p: string) => (p === "" ? path === `/${locale}` : path.startsWith(L(p)));
  const link = (p: string, label: string) => (
    <Link href={L(p)} aria-current={isActive(p) ? "page" : undefined}
      className={`whitespace-nowrap rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition hover:text-white xl:px-3 ${isActive(p) ? "text-white" : "text-white/80"}`}>{label}</Link>
  );

  return (
    <header ref={ref} className="sticky top-0 z-50 border-b border-white/10 bg-navy/95 backdrop-blur supports-[backdrop-filter]:bg-navy/85">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-2 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-navy">{t.skip}</a>
      <div className="container-x flex h-[68px] items-center justify-between gap-4">
        <Link href={L("")} aria-label="SmartManager" className="shrink-0"><Logo /></Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {link("", t.home)}
          <div className="relative">
            <button type="button" aria-expanded={dd === "products"} aria-haspopup="true" onClick={() => setDd(dd === "products" ? null : "products")}
              className="flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13.5px] font-medium text-white/80 transition hover:text-white xl:px-3">
              {t.products}<Icon name="chevron" className="h-3.5 w-3.5" />
            </button>
            {dd === "products" && (
              <div className="absolute start-0 top-full mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-card">
                {[["/products", t.allProducts, "cube"], ["/products?category=ai-solutions", t.ai, "bot"], ["/products?category=saas-platforms", t.saas, "cloud"], ["/products?category=applications", t.applications, "layers"]].map(([p, label, ic]) => (
                  <Link key={p} href={L(p)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy hover:bg-brand-50">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-100 text-brand"><Icon name={ic} className="h-4 w-4" /></span>{label}
                  </Link>
                ))}
              </div>
            )}
          </div>
          {link("/ai-solutions", t.ai)}
          {link("/saas-solutions", t.saas)}
          {link("/applications", t.applications)}
          {link("/about", t.about)}
        </nav>

        <div className="flex items-center gap-2">
          <div className="relative hidden sm:block">
            <button type="button" aria-expanded={dd === "lang"} aria-label={t.language} onClick={() => setDd(dd === "lang" ? null : "lang")}
              className="flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-white/85 hover:text-white">
              <Icon name="globe" className="h-4 w-4" />{locale.toUpperCase()}<Icon name="chevron" className="h-3 w-3" />
            </button>
            {dd === "lang" && (
              <ul className="absolute end-0 top-full mt-2 w-40 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-card">
                {locales.map((l) => (
                  <li key={l}><a href={swapLocale(path, l)} hrefLang={l} lang={l} aria-current={l === locale}
                    className={`block rounded-xl px-3 py-2 text-sm ${l === locale ? "bg-brand-50 font-semibold text-brand" : "text-navy hover:bg-surface"}`}>{localeNames[l]}</a></li>
                ))}
              </ul>
            )}
          </div>
          {me ? (
            <Link href={L("/account")} className="btn btn-sm hidden border border-white/25 text-white hover:bg-white/10 sm:inline-flex"><Icon name="user" className="h-4 w-4" />{t.account}</Link>
          ) : (
            <Link href={L("/login")} className="btn btn-sm hidden border border-white/25 text-white hover:bg-white/10 sm:inline-flex">{t.signIn}</Link>
          )}
          {/* In the bar on tablets and wide desktops; hidden at 1024–1279px where six tabs need the room (still in the mobile menu / page) */}
          <Link href={L("/products")} className="btn-primary btn-sm hidden whitespace-nowrap sm:inline-flex lg:hidden xl:inline-flex">{t.getStarted}</Link>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-lg text-white lg:hidden" aria-label={open ? t.close : t.menu} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
            <Icon name={open ? "x" : "menu"} className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* Rendered in a portal on <body>: the header has backdrop-filter, which would make it the containing block of any
          position:fixed child (the menu was sized to the 68px header and the page showed through). z-[45]: above the page and the
          floating assistant (z-40), below the header bar (z-50) so the close button stays reachable. */}
      {open && createPortal(
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-[68px] z-[45] overflow-y-auto overscroll-contain bg-navy px-4 pb-10 pt-4 lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {[["", t.home], ["/products", t.products], ["/ai-solutions", t.ai], ["/saas-solutions", t.saas], ["/applications", t.applications], ["/about", t.about]].map(([p, label]) => (
              <Link key={p} href={L(p)} className="border-b border-white/10 py-4 text-base font-medium text-white">{label}</Link>
            ))}
          </nav>
          <div className="mt-6 flex gap-2" role="group" aria-label={t.language}>
            {locales.map((l) => (
              <a key={l} href={swapLocale(path, l)} hrefLang={l} lang={l} className={`flex-1 rounded-xl border px-3 py-2.5 text-center text-sm font-medium ${l === locale ? "border-brand bg-brand text-white" : "border-white/20 text-white/85"}`}>{localeNames[l]}</a>
            ))}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Link href={me ? L("/account") : L("/login")} className="btn-ghost-dark">{me ? t.account : t.signIn}</Link>
            <Link href={L("/products")} className="btn-primary">{t.getStarted}</Link>
          </div>
        </div>,
        document.body,
      )}
    </header>
  );
}
