"use client";
import { useState } from "react";
import { LogoMark } from "./Logo";
import type { Dict } from "@/lib/i18n";

const bars = [38, 52, 44, 66, 58, 80, 72, 92];
const orders: [string, string, "paid" | "preparing" | "fresh"][] = [["#1042", "$24.50", "paid"], ["#1043", "$12.00", "preparing"], ["#1044", "$38.20", "fresh"], ["#1045", "$9.80", "paid"]];
const people: [string, number][] = [["AB", 24], ["KM", 18], ["SL", 15], ["RN", 9]];
const dot = { paid: "bg-emerald-400", preparing: "bg-amber-400", fresh: "bg-sky-400" } as const;
type Tab = "dashboard" | "orders" | "customers" | "analytics" | "settings";

/** Interactive illustration of the SmartManager dashboard: every tab and toggle works (sample data only). */
export default function DashboardMock({ t, compact = false }: { t: Dict["mock"]; compact?: boolean }) {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [on, setOn] = useState([true, true, false]);
  const tabs: [Tab, string][] = [["dashboard", t.dashboard], ["orders", t.orders], ["customers", t.customers], ["analytics", t.analytics], ["settings", t.settings]];
  const title = tabs.find(([k]) => k === tab)![1];

  return (
    <div className="flex h-full overflow-hidden rounded-lg bg-[#0E1A33] text-[10px] text-slate-300" dir="ltr">
      <nav aria-label="Dashboard preview" className="hidden w-[22%] shrink-0 border-e border-white/5 bg-[#0B1428] p-2.5 sm:block">
        <div className="mb-3 flex items-center gap-1.5 text-white"><LogoMark className="h-4 w-4" /><span className="text-[9px] font-semibold">SmartManager</span></div>
        {tabs.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined}
            className={`mb-1 block w-full rounded-md px-2 py-1.5 text-start transition ${tab === k ? "bg-brand/25 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>{l}</button>
        ))}
      </nav>
      <div className="flex-1 overflow-hidden p-3">
        <div className="mb-2 text-[11px] font-semibold text-white">{tab === "dashboard" ? t.overview : title}</div>

        {tab === "dashboard" && (<>
          <div className="grid grid-cols-3 gap-2">
            {[[t.orders, "256"], [t.revenue, "$4,890"], [t.customers, "1,240"]].map(([l, v]) => (
              <div key={l} className="rounded-lg bg-white/5 p-2"><div className="text-[8px] text-slate-400">{l}</div><div className="text-[13px] font-bold text-white">{v}</div></div>
            ))}
          </div>
          <div className={`mt-2 flex items-end gap-1.5 rounded-lg bg-white/5 p-2 ${compact ? "h-14" : "h-20"}`}>
            {bars.map((h, i) => <div key={i} className="flex-1 rounded-sm bg-gradient-to-t from-brand to-cyan" style={{ height: `${h}%` }} />)}
          </div>
        </>)}

        {tab === "orders" && (
          <ul className="space-y-1.5">
            {orders.slice(0, compact ? 3 : 4).map(([id, amt, st]) => (
              <li key={id} className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5">
                <span className="font-semibold text-white">{id}</span><span>{amt}</span>
                <span className="flex items-center gap-1.5"><i className={`h-1.5 w-1.5 rounded-full ${dot[st]}`} />{st === "paid" ? t.paid : st === "preparing" ? t.preparing : t.fresh}</span>
              </li>
            ))}
          </ul>
        )}

        {tab === "customers" && (
          <ul className="space-y-1.5">
            {people.slice(0, compact ? 3 : 4).map(([ini, n]) => (
              <li key={ini} className="flex items-center gap-2 rounded-lg bg-white/5 px-2.5 py-1.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-brand/40 text-[8px] font-bold text-white">{ini}</span>
                <span className="flex-1"><i className="block h-1.5 rounded-full bg-gradient-to-r from-brand to-cyan" style={{ width: `${n * 4}%` }} /></span>
                <span>{n} {t.visits}</span>
              </li>
            ))}
          </ul>
        )}

        {tab === "analytics" && (<>
          <div className="text-[8px] text-slate-400">{t.revenue} · {t.weekly}</div>
          <div className={`mt-1 flex items-end gap-1.5 rounded-lg bg-white/5 p-2 ${compact ? "h-[4.5rem]" : "h-28"}`}>
            {[...bars].reverse().map((h, i) => <div key={i} className="flex-1 rounded-sm bg-gradient-to-t from-brand to-cyan" style={{ height: `${h}%` }} />)}
          </div>
        </>)}

        {tab === "settings" && (
          <ul className="space-y-1.5">
            {[t.notifications, t.autoReply, t.voiceOrdering].slice(0, compact ? 2 : 3).map((l, i) => (
              <li key={l} className="flex items-center gap-2.5 rounded-lg bg-white/5 px-2.5 py-1.5">
                <button type="button" role="switch" aria-checked={on[i]} aria-label={l} onClick={() => setOn((s) => s.map((v, j) => (j === i ? !v : v)))}
                  className={`relative h-3.5 w-6 shrink-0 rounded-full transition ${on[i] ? "bg-brand" : "bg-white/20"}`}><i className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all ${on[i] ? "left-3" : "left-0.5"}`} /></button>
                <span>{l}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
