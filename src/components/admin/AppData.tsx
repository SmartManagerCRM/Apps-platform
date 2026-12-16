import Link from "next/link";
import type { Failure } from "@/lib/activation";

export const NOTICE = {
  not_configured: "The apps activation service is not connected yet. Set ACTIVATION_API_URL and ACTIVATION_API_TOKEN in the site's environment (see docs/ENVIRONMENT.md), then restart.",
  unauthorized: "The activation service refused the token. Check ACTIVATION_API_TOKEN (it must be the website read-only token).",
  unavailable: "The activation service could not be reached right now. Try again in a moment.",
} as const;

export const when = (ms: number | null | undefined) => (ms ? new Date(ms).toISOString().slice(0, 16).replace("T", " ") : "—");
export const money = (minor: number | null, cur: string | null) => (minor == null ? "—" : `${(minor / 100).toFixed(2)} ${cur ?? ""}`.trim());

export function Unavailable({ f }: { f: Failure }) {
  return <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{NOTICE[f.reason]}</p>;
}

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700", trial: "bg-sky-50 text-sky-700", trial_expired: "bg-rose-50 text-rose-700", signed_in: "bg-slate-100 text-slate-600",
  succeeded: "bg-emerald-50 text-emerald-700", pending: "bg-amber-50 text-amber-800", failed: "bg-rose-50 text-rose-700", refunded: "bg-slate-100 text-slate-600",
};
export const StatusChip = ({ status }: { status: string }) => <span className={`chip ${STATUS_STYLE[status] ?? "bg-slate-100 text-slate-600"}`}>{status.replace("_", " ")}</span>;

/** "Website | Apps" switch used on the Customers and Purchases pages. */
export function SourceTabs({ base, source, extra = "" }: { base: string; source: "site" | "apps"; extra?: string }) {
  const cls = (on: boolean) => `chip ${on ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-200"}`;
  return (
    <p className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Data source">
      <Link href={base} className={cls(source === "site")}>Website</Link>
      <Link href={`${base}?source=apps${extra}`} className={cls(source === "apps")}>Apps (installable products)</Link>
    </p>
  );
}

/** Product selector (GET form) that keeps the other filters. */
export function ProductSelect({ products, value, keep }: { products: { id: string; name: string }[]; value: string; keep?: Record<string, string> }) {
  return (
    <>
      {Object.entries(keep ?? {}).filter(([, v]) => v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <select name="product" defaultValue={value} className="input max-w-[16rem]" aria-label="Product">
        <option value="">All products</option>
        {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </>
  );
}

export function Pager({ page, total, per, href }: { page: number; total: number; per: number; href: (p: number) => string }) {
  return (
    <div className="mt-4 flex items-center gap-3 text-sm">
      {page > 1 ? <Link className="btn-outline" href={href(page - 1)}>Previous</Link> : <span />}
      <span className="text-ink-muted">{total ? (page - 1) * per + 1 : 0}–{Math.min(page * per, total)} of {total}</span>
      {page * per < total && <Link className="btn-outline" href={href(page + 1)}>Next</Link>}
    </div>
  );
}
