import type { Dict } from "@/lib/i18n";
export const Status = ({ v, t }: { v: string; t: Dict }) => {
  const good = ["active", "paid", "granted"].includes(v), bad = ["failed", "revoked", "denied", "expired", "cancelled", "refunded", "past_due"].includes(v);
  return <span className={`chip ${good ? "bg-emerald-50 text-emerald-700" : bad ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>{(t.status as Record<string, string>)[v] ?? v}</span>;
};
export const Empty = ({ text }: { text: string }) => <p className="card p-8 text-center text-sm text-ink-muted">{text}</p>;
export const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mb-6"><h2 className="mb-3 text-lg font-bold">{title}</h2>{children}</section>
);
