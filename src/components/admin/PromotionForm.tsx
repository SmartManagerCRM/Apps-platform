import { ELIGIBILITY_LABEL, TRIGGER_LABEL, type Catalog, type Promotion } from "@/lib/promotions";

const dt = (ms: number | null | undefined) => (ms ? new Date(ms).toISOString().slice(0, 16) : "");
const money = (minor: number, cur: string) => `${(minor / 100).toFixed(2)} ${cur}`;

/**
 * Create / edit form. Products and plans come from the activation service's live catalog, never from a hardcoded list.
 * `partial` (an already running promotion): only the text, the end of the allocation window and the redemption limit can change.
 */
export default function PromotionForm({ catalog, promo, action, partial = false }: { catalog: Catalog; promo?: Promotion; action: (fd: FormData) => Promise<void>; partial?: boolean }) {
  const hours = promo?.durationHours ?? 72;
  const unit = hours % 168 === 0 ? 168 : hours % 24 === 0 ? 24 : 1;
  const selected = new Map((promo?.products ?? []).map((p) => [p.productId, p.planIds]));
  const off = partial;
  return (
    <form action={action} className="space-y-6">
      {promo && <input type="hidden" name="id" value={promo.id} />}
      {partial && <input type="hidden" name="partial" value="1" />}
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label" htmlFor="name">Promotion name *</label><input id="name" name="name" className="input" required minLength={3} maxLength={120} defaultValue={promo?.name ?? ""} placeholder="Welcome Offer December 2026" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="description">Internal description</label><textarea id="description" name="description" rows={2} className="input" defaultValue={promo?.description ?? ""} /></div>
        <div><label className="label" htmlFor="type">Promotion type</label>
          <select id="type" name="type" className="input" defaultValue={promo?.type ?? "percentage"} disabled={off}>
            <option value="percentage">Percentage discount</option><option value="fixed">Fixed amount discount</option><option value="price">Promotional subscription price</option>
          </select><p className="mt-1 text-xs text-ink-muted">All three are applied to the real Dodo checkout as an exact percentage computed on the server.</p></div>
        <div><label className="label" htmlFor="value">Discount value *</label>
          <input id="value" name="value" type="number" step="0.01" min="0" className="input" required disabled={off} defaultValue={promo ? (promo.type === "percentage" ? promo.percent ?? "" : promo.value / 100) : 20} />
          <p className="mt-1 text-xs text-ink-muted">Percentage: 20 means 20% off. Fixed amount / promotional price: in whole currency units (e.g. 10 = $10).</p></div>
        <div><label className="label" htmlFor="currency">Currency (fixed amount / promotional price)</label><input id="currency" name="currency" className="input" maxLength={3} placeholder="USD" defaultValue={promo?.currency ?? ""} disabled={off} /></div>
        <div className="grid grid-cols-2 gap-2"><div><label className="label" htmlFor="durationValue">Offer duration *</label><input id="durationValue" name="durationValue" type="number" min="1" className="input" required disabled={off} defaultValue={hours / unit} /></div>
          <div><label className="label" htmlFor="durationUnit">Unit</label><select id="durationUnit" name="durationUnit" className="input" defaultValue={unit} disabled={off}><option value="1">hours</option><option value="24">days</option><option value="168">weeks</option></select></div></div>
        <div className="sm:col-span-2"><p className="text-xs text-ink-muted">The duration counts from the moment the customer receives the offer (server time) and never restarts.</p></div>
      </div>

      <div className="card p-5">
        <h2 className="mb-1 text-lg font-semibold">Applicable products and plans</h2>
        <p className="mb-3 text-sm text-ink-muted">Loaded live from the activation service. Leave all plans of a product unticked to apply to every plan of that product.</p>
        <div className="space-y-3">
          {catalog.products.map((p) => (
            <fieldset key={p.id} className="rounded-xl border border-slate-200 p-3" disabled={off}>
              <label className="flex items-center gap-2 font-semibold"><input type="checkbox" name="product" value={p.id} defaultChecked={selected.has(p.id)} className="h-4 w-4 accent-brand" />{p.name} <span className="font-mono text-xs font-normal text-ink-muted">{p.id}</span></label>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 ps-6">
                {p.plans.filter((x) => x.active).map((x) => <label key={x.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="plan" value={`${p.id}|${x.id}`} defaultChecked={(selected.get(p.id) ?? []).includes(x.id)} className="h-4 w-4 accent-brand" />{x.name} · {x.type} · {money(x.priceMinor, x.currency)}</label>)}
                {!p.plans.some((x) => x.active) && <span className="text-sm text-ink-muted">No active plans yet.</span>}
              </div>
            </fieldset>
          ))}
          {!catalog.products.length && <p className="text-sm text-ink-muted">No products are connected to the activation service yet.</p>}
        </div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <div><label className="label" htmlFor="eligibility">Eligible customers</label><select id="eligibility" name="eligibility" className="input" defaultValue={promo?.eligibility ?? "new"} disabled={off}>{catalog.eligibilities.map((e) => <option key={e} value={e}>{ELIGIBILITY_LABEL[e] ?? e}</option>)}</select>
          <p className="mt-1 text-xs text-ink-muted">“New” = accounts created after the promotion starts that have not bought anything.</p></div>
        <div><label className="label" htmlFor="segment">Segment (only for “Selected segment”)</label><select id="segment" name="segment" className="input" defaultValue={promo?.segment ?? ""} disabled={off}><option value="">—</option><option value="unpaid">Customers who have not purchased</option><option value="paid">Customers who purchased</option></select></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="trigger">Activation trigger</label><select id="trigger" name="trigger" className="input" defaultValue={promo?.trigger ?? "trial_activation"} disabled={off}>{catalog.triggers.map((t) => <option key={t} value={t}>{TRIGGER_LABEL[t] ?? t}</option>)}</select>
          <p className="mt-1 text-xs text-ink-muted">Welcome Offer: “First real business trial activation”. Demo use and email verification alone never start the countdown.</p></div>
        <div><label className="label" htmlFor="startAt">Promotion start (UTC)</label><input id="startAt" name="startAt" type="datetime-local" className="input" defaultValue={dt(promo?.startAt)} disabled={off} /></div>
        <div><label className="label" htmlFor="endAt">Promotion end (UTC) — last moment new offers can be given</label><input id="endAt" name="endAt" type="datetime-local" className="input" defaultValue={dt(promo?.endAt)} /></div>
        <div><label className="label" htmlFor="countries">Applicable countries</label><input id="countries" name="countries" className="input" placeholder="All countries (or TN, DZ, MA …)" defaultValue={promo?.countries?.join(", ") ?? ""} disabled={off} /></div>
        <div><label className="label" htmlFor="maxRedemptions">Maximum redemptions (optional)</label><input id="maxRedemptions" name="maxRedemptions" type="number" min="1" className="input" defaultValue={promo?.maxRedemptions ?? ""} /></div>
      </div>

      <div className="flex flex-wrap gap-3">
        {!promo && (<><button name="intent" value="draft" className="btn-outline">Save as draft</button><button name="intent" value="activate" className="btn-primary">Save and activate</button></>)}
        {promo && <button className="btn-primary">Save changes</button>}
      </div>
    </form>
  );
}
