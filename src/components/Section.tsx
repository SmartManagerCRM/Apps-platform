import Link from "next/link";
import { Icon } from "./Icons";

export function SectionHead({ eyebrow, title, sub, center = true, dark = false }: { eyebrow?: string; title: string; sub?: string; center?: boolean; dark?: boolean }) {
  return (
    <div className={`${center ? "mx-auto text-center" : ""} max-w-3xl`}>
      {eyebrow && <span className={`eyebrow ${dark ? "!bg-white/10 !text-cyan" : ""}`}>{eyebrow}</span>}
      <h2 className={`mt-3 text-balance text-3xl font-extrabold leading-tight sm:text-4xl ${dark ? "!text-white" : ""}`}>{title}</h2>
      {sub && <p className={`mt-4 text-base leading-7 ${dark ? "text-slate-300" : "text-ink-muted"}`}>{sub}</p>}
    </div>
  );
}

export function PageHero({ eyebrow, title, text, children }: { eyebrow?: string; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <section className="hero-bg text-white">
      <div className="container-x py-14 text-center sm:py-20">
        {eyebrow && <span className="eyebrow !bg-white/10 !text-cyan">{eyebrow}</span>}
        <h1 className="mx-auto mt-4 max-w-4xl text-balance text-3xl font-extrabold !text-white sm:text-5xl">{title}</h1>
        {text && <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">{text}</p>}
        {children}
      </div>
    </section>
  );
}

export function ArrowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">{children}<Icon name="arrow" className="h-4 w-4 rtl:rotate-180" /></Link>;
}
