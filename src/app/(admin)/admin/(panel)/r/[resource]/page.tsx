import Link from "next/link";
import { notFound } from "next/navigation";
import { Cell, Flash, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { resources } from "@/lib/admin/resources";
import { requireStaff } from "@/lib/session";

const FROM: Record<string, string> = {
  products: "products p LEFT JOIN categories c ON c.id = p.category_id",
  plans: "pricing_plans pl JOIN products p ON p.id = pl.product_id LEFT JOIN payment_providers pr ON pr.id = pl.provider_id",
  media: "product_media m JOIN products p ON p.id = m.product_id",
  downloads: "downloads d JOIN products p ON p.id = d.product_id",
  licenses: "licenses l JOIN products p ON p.id = l.product_id",
};

export default async function List({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { resource } = await params;
  const r = resources[resource];
  if (!r) notFound();
  await requireStaff(r.module);
  const sp = await searchParams;
  const from = FROM[resource] ?? r.table;
  const rows = await sql.unsafe(`SELECT ${r.select} FROM ${from} ${r.where ? "WHERE " + r.where : ""} ORDER BY ${r.orderBy} LIMIT 500`);
  const canCreate = resource !== "licenses" || true;
  return (
    <>
      <PageTitle title={r.title} sub={r.description} action={canCreate && <Link href={`/admin/r/${r.key}/new`} className="btn-primary">New {r.singular}</Link>} />
      <Flash sp={sp} />
      <div className="table-wrap"><table><thead><tr>{r.columns.map((c) => <th key={c.key}>{c.label}</th>)}<th /></tr></thead><tbody>
        {rows.map((row: any) => (
          <tr key={row.id}>{r.columns.map((c) => <td key={c.key} className="max-w-[320px] truncate"><Cell v={row[c.key]} /></td>)}<td className="text-end"><Link className="font-semibold text-brand" href={`/admin/r/${r.key}/${row.id}`}>Edit</Link></td></tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={r.columns.length + 1} className="py-10 text-center text-ink-muted">Nothing here yet.</td></tr>}
      </tbody></table></div>
    </>
  );
}
