import { Cell, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { Pager, ProductSelect, SourceTabs, StatusChip, Unavailable, money, when } from "@/components/admin/AppData";
import { APP_PAGE, loadAppPayments, loadAppProducts } from "@/lib/activation";

export default async function Purchases({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("purchases");
  const sp = await searchParams;
  const { status } = sp;
  if (sp.source === "apps") return <AppPurchases sp={sp} />;
  const productId = /^[0-9a-f-]{36}$/i.test(sp.product ?? "") ? (sp.product as string) : "";
  const productList = await sql`SELECT id, slug FROM products ORDER BY slug`;
  const rows = await sql`SELECT o.*, p.slug AS product, pr.key AS provider FROM orders o LEFT JOIN products p ON p.id = o.product_id LEFT JOIN payment_providers pr ON pr.id = o.provider_id
    WHERE (${status ?? ""}::text = '' OR o.status = ${status ?? ""}::text) AND (${productId}::text = '' OR o.product_id::text = ${productId}::text) ORDER BY o.created_at DESC LIMIT 300`;
  const link = (over: Record<string, string>) => { const q = new URLSearchParams({ ...(status ? { status } : {}), ...(productId ? { product: productId } : {}), ...over }); for (const [k, v] of [...q]) if (!v) q.delete(k); return q.toString() ? `?${q}` : "?"; };
  const cols = ["created_at", "email", "product", "provider", "provider_order_ref", "amount", "currency", "status"] as const;
  return (
    <>
      <PageTitle title="Purchases" sub="Orders and transaction status. An order becomes “paid” only after a verified provider webhook; this list is read-only by design." />
      <SourceTabs base="/admin/purchases" source="site" />
      <form className="mb-3 flex flex-wrap gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <ProductSelect products={productList.map((x) => ({ id: x.id as string, name: x.slug as string }))} value={productId} />
        <button className="btn-outline">Filter by product</button>
      </form>
      <p className="mb-4 flex flex-wrap gap-2 text-sm">{["", "pending", "paid", "failed", "refunded", "cancelled"].map((s) => <a key={s} href={link({ status: s })} className={`chip ${status === s || (!status && !s) ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-200"}`}>{s || "all"}</a>)}</p>
      <div className="table-wrap"><table><thead><tr>{cols.map((c) => <th key={c}>{c.replace("_", " ")}</th>)}</tr></thead><tbody>
        {rows.map((r) => <tr key={r.id}>{cols.map((c) => <td key={c} className={c === "email" || c === "provider_order_ref" ? "break-all" : ""}><Cell v={r[c]} /></td>)}</tr>)}
        {!rows.length && <tr><td colSpan={cols.length} className="py-10 text-center text-ink-muted">No orders yet.</td></tr>}
      </tbody></table></div>
    </>
  );
}

/** Payments made for the installable apps (from the apps activation service), by product. */
async function AppPurchases({ sp }: { sp: Record<string, string | undefined> }) {
  const product = (sp.product ?? "").trim().slice(0, 64);
  const status = ["pending", "succeeded", "failed", "refunded"].includes(sp.status ?? "") ? (sp.status as string) : "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const [r, pr] = await Promise.all([loadAppPayments({ status: status || undefined, page, product: product || undefined }), loadAppProducts()]);
  const products = pr.ok ? pr.products : [];
  const name = (id: string) => products.find((p) => p.id === id)?.name ?? id;
  const href = (p: number) => `/admin/purchases?${new URLSearchParams({ source: "apps", product, status, page: String(p) })}`;
  return (
    <>
      <PageTitle title="Purchases" sub="Payments for the installable apps. A payment is “succeeded” only after the provider's verified confirmation; read-only." />
      <SourceTabs base="/admin/purchases" source="apps" />
      {!r.ok ? <Unavailable f={r} /> : (
        <>
          {r.revenue.length > 0 && (
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {r.revenue.filter((x) => !product || x.productId === product).map((x) => (
                <div key={x.productId + x.currency} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-xl font-bold">{money(x.totalMinor, x.currency)}</p><p className="text-xs text-ink-muted">{name(x.productId)} · {x.payments} paid</p></div>
              ))}
            </div>
          )}
          <form className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="source" value="apps" />
            <ProductSelect products={products} value={product} />
            <select name="status" defaultValue={status} className="input max-w-[12rem]"><option value="">All statuses</option>{["succeeded", "pending", "failed", "refunded"].map((s) => <option key={s} value={s}>{s}</option>)}</select>
            <button className="btn-outline">Apply</button>
          </form>
          <div className="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Plan</th><th>Customer</th><th>Amount</th><th>Status</th><th>Provider ref</th></tr></thead><tbody>
            {r.payments.map((p) => (
              <tr key={p.id}>
                <td>{when(p.createdAt)}</td><td className="font-semibold">{p.productName ?? p.productId}</td><td>{p.planName} <span className="text-xs text-ink-muted">({p.planType})</span></td>
                <td dir="ltr" className="break-all text-start">{p.email}</td><td>{money(p.amountMinor, p.currency)}</td><td><StatusChip status={p.status} /></td><td className="break-all text-xs">{p.providerPaymentId ?? "—"}</td>
              </tr>
            ))}
            {!r.payments.length && <tr><td colSpan={7} className="py-10 text-center text-ink-muted">No app payments yet.</td></tr>}
          </tbody></table></div>
          <Pager page={page} total={r.total} per={APP_PAGE} href={href} />
        </>
      )}
    </>
  );
}
