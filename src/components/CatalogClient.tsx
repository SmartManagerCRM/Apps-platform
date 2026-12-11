"use client";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "./Icons";

export type CatalogItem = { id: string; text: string; category: string; type: string; status: string; pricing: string; node: React.ReactNode };
type Opt = { value: string; label: string };
export type CatalogLabels = {
  search: string; category: string; type: string; status: string; pricing: string; all: string; clear: string; noResults: string;
  results: string; resultsOne: string;
};
type Filters = { q: string; category: string; type: string; status: string; pricing: string };
const empty: Filters = { q: "", category: "", type: "", status: "", pricing: "" };

export default function CatalogClient({ items, facets, labels }: {
  items: CatalogItem[]; labels: CatalogLabels;
  facets: { category: Opt[]; type: Opt[]; status: Opt[]; pricing: Opt[] };
}) {
  const [f, setF] = useState<Filters>(empty);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setF({ q: sp.get("q") ?? "", category: sp.get("category") ?? "", type: sp.get("type") ?? "", status: sp.get("status") ?? "", pricing: sp.get("pricing") ?? "" });
  }, []);

  const update = (patch: Partial<Filters>) => {
    const next = { ...f, ...patch };
    setF(next);
    const sp = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => v && sp.set(k, v));
    window.history.replaceState(null, "", sp.toString() ? `?${sp}` : window.location.pathname);
  };

  const shown = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return items.filter((i) =>
      (!q || i.text.includes(q)) && (!f.category || i.category === f.category) && (!f.type || i.type === f.type) &&
      (!f.status || i.status === f.status) && (!f.pricing || i.pricing === f.pricing));
  }, [items, f]);

  const dirty = Object.values(f).some(Boolean);
  const select = (key: keyof Filters, label: string, opts: Opt[]) => (
    <div>
      <label className="label" htmlFor={`f-${key}`}>{label}</label>
      <select id={`f-${key}`} className="input" value={f[key]} onChange={(e) => update({ [key]: e.target.value })}>
        <option value="">{labels.all}</option>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  return (
    <div>
      <div className="card p-4 sm:p-5">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input type="search" aria-label={labels.search} placeholder={labels.search} value={f.q} onChange={(e) => update({ q: e.target.value })} className="input ps-11" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {select("category", labels.category, facets.category)}
          {select("type", labels.type, facets.type)}
          {select("status", labels.status, facets.status)}
          {select("pricing", labels.pricing, facets.pricing)}
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between text-sm text-ink-muted" aria-live="polite">
        <span>{shown.length === 1 ? labels.resultsOne : labels.results.replace("{n}", String(shown.length))}</span>
        {dirty && <button type="button" onClick={() => { setF(empty); window.history.replaceState(null, "", window.location.pathname); }} className="font-semibold text-brand hover:underline">{labels.clear}</button>}
      </div>
      {shown.length ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((i) => <div key={i.id}>{i.node}</div>)}</div>
      ) : (
        <p className="card mt-4 p-10 text-center text-ink-muted">{labels.noResults}</p>
      )}
    </div>
  );
}
