import { Icon } from "./Icons";
import { LogoMark } from "./Logo";
import type { Dict } from "@/lib/i18n";

const bars = [38, 52, 44, 66, 58, 80, 72, 92];

function Dashboard({ t, compact = false }: { t: Dict["mock"]; compact?: boolean }) {
  return (
    <div className="flex h-full overflow-hidden rounded-lg bg-[#0E1A33] text-[10px] text-slate-300" dir="ltr">
      <div className="hidden w-[22%] shrink-0 border-e border-white/5 bg-[#0B1428] p-2.5 sm:block">
        <div className="mb-3 flex items-center gap-1.5 text-white"><LogoMark className="h-4 w-4" /><span className="text-[9px] font-semibold">SmartManager</span></div>
        {[t.dashboard, t.orders, t.customers, t.analytics, t.settings].map((l, i) => (
          <div key={l} className={`mb-1 rounded-md px-2 py-1.5 ${i === 0 ? "bg-brand/25 text-white" : "text-slate-400"}`}>{l}</div>
        ))}
      </div>
      <div className="flex-1 p-3">
        <div className="mb-2 text-[11px] font-semibold text-white">{t.overview}</div>
        <div className="grid grid-cols-3 gap-2">
          {[[t.orders, "256"], [t.revenue, "$4,890"], [t.customers, "1,240"]].map(([l, v]) => (
            <div key={l} className="rounded-lg bg-white/5 p-2"><div className="text-[8px] text-slate-400">{l}</div><div className="text-[13px] font-bold text-white">{v}</div></div>
          ))}
        </div>
        <div className={`mt-2 flex items-end gap-1.5 rounded-lg bg-white/5 p-2 ${compact ? "h-14" : "h-20"}`}>
          {bars.map((h, i) => <div key={i} className="flex-1 rounded-sm bg-gradient-to-t from-brand to-cyan" style={{ height: `${h}%` }} />)}
        </div>
      </div>
    </div>
  );
}

function AssistantCard({ t }: { t: Dict["mock"] }) {
  return (
    <div className="w-56 rounded-2xl bg-white p-3 text-navy shadow-2xl" dir="auto">
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold"><span className="flex items-center gap-1.5"><span className="grid h-5 w-5 place-items-center rounded-full bg-brand text-white"><Icon name="bot" className="h-3 w-3" /></span>{t.assistant}</span><Icon name="x" className="h-3 w-3 text-slate-400" /></div>
      <div className="rounded-xl bg-brand-50 p-2.5 text-[11px] leading-snug">{t.hello}</div>
      <div className="mt-2 space-y-1.5">
        {[[t.orderNow, "cart"], [t.bookService, "calendar"], [t.getInfo, "chat"]].map(([l, ic]) => (
          <div key={l} className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-brand"><Icon name={ic} className="h-3.5 w-3.5" />{l}</div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] text-slate-400">{t.typeMessage}<Icon name="mic" className="h-3.5 w-3.5 text-brand" /></div>
    </div>
  );
}

/** Hero composition: laptop dashboard + floating AI assistant. Pure HTML/CSS: no image weight. */
export function HeroVisual({ t }: { t: Dict["mock"] }) {
  return (
    <figure className="relative mx-auto w-full max-w-[640px]" aria-label={t.sample}>
      <div className="rounded-2xl border border-white/10 bg-[#1b2a4a] p-2 shadow-2xl ring-1 ring-white/10 sm:p-3">
        <div className="aspect-[16/10]"><Dashboard t={t} /></div>
      </div>
      <div className="mx-auto h-2 w-[104%] -translate-x-[2%] rounded-b-2xl bg-gradient-to-b from-slate-300 to-slate-500 rtl:translate-x-[2%]" />
      <div className="absolute -bottom-6 end-0 hidden scale-90 sm:block md:end-[-1.5rem] md:scale-100"><AssistantCard t={t} /></div>
      <figcaption className="sr-only">{t.sample}</figcaption>
    </figure>
  );
}

/** Featured product composition: phone assistant + analytics dashboard. */
export function AgentMock({ t }: { t: Dict["mock"] }) {
  return (
    <figure className="relative mx-auto w-full max-w-[560px]" aria-label={t.sample}>
      <div className="rounded-2xl bg-[#1b2a4a] p-2.5 shadow-2xl"><div className="aspect-[16/10]"><Dashboard t={t} compact /></div></div>
      <div className="absolute -bottom-8 start-3 rotate-[-2deg] sm:start-[-1.5rem] rtl:rotate-[2deg]"><AssistantCard t={t} /></div>
      <figcaption className="sr-only">{t.sample}</figcaption>
    </figure>
  );
}

export function SampleNote({ t, dark = false }: { t: Dict["mock"]; dark?: boolean }) {
  return <p className={`mt-12 text-center text-[11px] ${dark ? "text-white/50" : "text-ink-muted"}`}>{t.sample}</p>;
}
