import DashboardMock from "./DashboardMock";
import Assistant from "./Assistant";
import type { Dict } from "@/lib/i18n";

/** Hero composition: laptop dashboard + floating AI assistant. Pure HTML/CSS: no image weight. */
export function HeroVisual({ t, locale }: { t: Dict["mock"]; locale: string }) {
  return (
    <figure className="relative mx-auto w-full max-w-[640px]" aria-label={t.sample}>
      <div className="rounded-2xl border border-white/10 bg-[#1b2a4a] p-2 shadow-2xl ring-1 ring-white/10 sm:p-3">
        <div className="aspect-[16/10]"><DashboardMock t={t} /></div>
      </div>
      <div className="mx-auto h-2 w-[104%] -translate-x-[2%] rounded-b-2xl bg-gradient-to-b from-slate-300 to-slate-500 rtl:translate-x-[2%]" />
      <div className="relative z-10 mt-6 flex justify-center sm:absolute sm:-bottom-24 sm:right-[-1.5rem] sm:mt-0 lg:right-[-3rem]"><Assistant t={t} locale={locale} /></div>
      <figcaption className="sr-only">{t.sample}</figcaption>
    </figure>
  );
}

/** Featured product composition: phone assistant + analytics dashboard. */
export function AgentMock({ t, locale }: { t: Dict["mock"]; locale: string }) {
  return (
    <figure className="relative mx-auto w-full max-w-[560px]" aria-label={t.sample}>
      <div className="rounded-2xl bg-[#1b2a4a] p-2.5 shadow-2xl"><div className="aspect-[16/10]"><DashboardMock t={t} compact /></div></div>
      <div className="relative z-10 mt-6 flex justify-center sm:absolute sm:-bottom-24 sm:right-[-1.5rem] sm:mt-0 lg:right-[-3rem]"><Assistant t={t} locale={locale} /></div>
      <figcaption className="sr-only">{t.sample}</figcaption>
    </figure>
  );
}

export function SampleNote({ t, dark = false }: { t: Dict["mock"]; dark?: boolean }) {
  return <p className={`mt-12 text-center text-[11px] ${dark ? "text-white/50" : "text-ink-muted"}`}>{t.sample}</p>;
}
