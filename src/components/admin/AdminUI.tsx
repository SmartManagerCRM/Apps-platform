import LicenseTypeSync from "./LicenseTypeSync";
import PriceFields from "./PriceFields";
import Link from "next/link";
import { sql } from "@/lib/db";
import { locales } from "@/lib/i18n/config";
import { encodeT, type Field, type Resource } from "@/lib/admin/resources";

export function Flash({ sp }: { sp: Record<string, string | undefined> }) {
  if (sp.error) return <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{sp.error}</p>;
  if (sp.saved || sp.deleted) return <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{sp.note ?? (sp.deleted ? "Deleted." : "Saved.")}</p>;
  return null;
}
export const PageTitle = ({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">{title}</h1>{sub && <p className="mt-1 max-w-3xl text-sm text-ink-muted">{sub}</p>}</div>{action}</div>
);
export const Cell = ({ v }: { v: unknown }) => {
  if (typeof v === "boolean") return <span className={`chip ${v ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{v ? "yes" : "no"}</span>;
  if (v instanceof Date) return <>{v.toISOString().slice(0, 16).replace("T", " ")}</>;
  return <>{v == null || v === "" ? "—" : String(v)}</>;
};

export async function loadOptions() {
  const [categories, products, providers] = await Promise.all([
    sql`SELECT id, slug AS label FROM categories ORDER BY sort`, sql`SELECT id, slug AS label FROM products ORDER BY slug`, sql`SELECT id, key AS label FROM payment_providers ORDER BY key`,
  ]);
  const m = (rows: any[]) => rows.map((r) => ({ value: r.id as string, label: r.label as string }));
  return { categories: m(categories), products: m(products), providers: m(providers) };
}

function FieldInput({ f, value, opts }: { f: Field; value: any; opts: Awaited<ReturnType<typeof loadOptions>> }) {
  const id = `f-${f.name}`;
  const common = { id, name: f.name, className: "input" } as const;
  const v = value ?? f.defaultValue ?? "";
  let input: React.ReactNode;
  if (f.type === "checkbox") input = <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={f.name} defaultChecked={value ?? f.defaultValue === true} className="h-4 w-4 accent-brand" />{f.label}</label>;
  else if (f.type === "select") {
    const list = Array.isArray(f.options) ? f.options : f.options ? opts[f.options] : [];
    input = <select {...common} defaultValue={value ?? f.defaultValue ?? ""} required={f.required}>{(f.nullable || !f.required) && <option value="">—</option>}{list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
  } else if (f.type === "textarea") input = <textarea {...common} rows={3} defaultValue={v} />;
  else if (f.type === "datetime") input = <input {...common} type="datetime-local" defaultValue={value ? new Date(value).toISOString().slice(0, 16) : ""} />;
  else if (f.type === "color") input = <input {...common} type="color" defaultValue={v || "#3478F6"} className="h-10 w-20 rounded-lg border border-slate-300" />;
  else input = <input {...common} type={f.type === "number" ? "number" : "text"} step={f.type === "number" ? (f.integer ? 1 : "any") : undefined} min={f.type === "number" ? f.min : undefined} max={f.type === "number" ? f.max : undefined} defaultValue={v} required={f.required} dir={f.type === "url" || f.name === "slug" ? "ltr" : undefined} />;
  return (
    <div>{f.type !== "checkbox" && <label className="label" htmlFor={id}>{f.label}{f.required && " *"}</label>}{input}{f.help && <p className="mt-1 text-xs text-ink-muted">{f.help}</p>}</div>
  );
}

export async function ResourceForm({ r, row, action }: { r: Resource; row: Record<string, any> | null; action: (fd: FormData) => Promise<void> }) {
  const opts = await loadOptions();
  const tcol = r.translatedColumn ?? "translations";
  const tr = row?.[tcol] ?? {};
  return (
    <form action={action} className="space-y-6">
      {r.key === "licenses" && <LicenseTypeSync />}
      <div className="card grid gap-4 p-5 sm:grid-cols-2">{r.fields.map((f) => <div key={f.name} className={f.type === "textarea" || f.type === "checkbox" ? "sm:col-span-2" : ""}><FieldInput f={f} value={row?.[f.name]} opts={opts} /></div>)}</div>
      {r.pricing && <PriceFields initial={{ price_monthly: row?.price_monthly, price_annual: row?.price_annual, price_one_time: row?.price_one_time, price_lifetime: row?.price_lifetime, price_currency: row?.price_currency }} />}
      {r.translated && (
        <div className="space-y-3">
          {locales.map((l) => (
            <details key={l} open={l === "en"} className="card p-5">
              <summary className="cursor-pointer text-sm font-bold uppercase tracking-wide">{l === "en" ? "English (required)" : l === "fr" ? "Français" : "العربية"}</summary>
              <div className="mt-4 grid gap-4" dir={l === "ar" ? "rtl" : "ltr"}>
                {r.translated!.map((tf) => (
                  <div key={tf.key}>
                    <label className="label" htmlFor={`tr-${l}-${tf.key}`}>{tf.label}</label>
                    {tf.kind === "text" ? <input id={`tr-${l}-${tf.key}`} name={`tr.${l}.${tf.key}`} defaultValue={encodeT(tf.kind, tr[l]?.[tf.key])} className="input" />
                      : <textarea id={`tr-${l}-${tf.key}`} name={`tr.${l}.${tf.key}`} rows={tf.kind === "body" ? 16 : tf.kind === "textarea" ? 3 : 4} defaultValue={encodeT(tf.kind, tr[l]?.[tf.key])} className="input font-mono text-[13px]" />}
                    {tf.help && <p className="mt-1 text-xs text-ink-muted" dir="ltr">{tf.help}</p>}
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}
      <div className="flex gap-3"><button className="btn-primary">Save</button><Link href={`/admin/r/${r.key}`} className="btn-outline">Cancel</Link></div>
    </form>
  );
}
