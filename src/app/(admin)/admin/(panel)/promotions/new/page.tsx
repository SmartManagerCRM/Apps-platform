import { Flash, PageTitle } from "@/components/admin/AdminUI";
import PromotionForm from "@/components/admin/PromotionForm";
import { createPromotionAction } from "@/app/actions/promotions";
import { errText, loadCatalog } from "@/lib/promotions";
import { requireStaff } from "@/lib/session";
import { sql, Row } from "@/lib/db";
import { toActivationId } from "@/lib/promotions";

export const dynamic = "force-dynamic";

export default async function NewPromotion({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("promotions");
  const sp = await searchParams;
  const cat = await loadCatalog();
  // Website products (the existing product management) that the activation service does not know yet cannot receive promotions: tell the admin.
  let missing: string[] = [];
  if (cat.ok) {
    try {
      const rows = await sql<Row[]>`SELECT slug FROM products ORDER BY slug`;
      const known = new Set(cat.data.products.map((p) => p.id));
      missing = rows.map((r) => String(r.slug)).filter((s) => !known.has(toActivationId(s)));
    } catch { /* optional hint only */ }
  }
  return (
    <>
      <PageTitle title="New promotion" sub="Create a draft, check it, then activate it." />
      <Flash sp={sp} />
      {!cat.ok ? <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{errText(cat.error)}</p> : (
        <>
          {missing.length > 0 && <p className="mb-4 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Website products not yet connected to the activation service (no promotions possible until they are): {missing.join(", ")}.</p>}
          <PromotionForm catalog={cat.data} action={createPromotionAction} />
        </>
      )}
    </>
  );
}
