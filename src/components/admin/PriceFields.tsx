"use client";
import { useEffect, useRef } from "react";

type Init = { price_monthly?: number | null; price_annual?: number | null; price_one_time?: number | null; price_lifetime?: number | null; price_currency?: string | null };
const CURRENCIES = ["USD", "EUR", "GBP", "TND", "AED", "SAR", "MAD", "DZD", "EGP"];

/** Price inputs that follow the "Pricing model" select: subscription → monthly + annual, one-time / lifetime → a single price,
 *  free / contact → none (the website shows "Free" / "Contact for pricing"). Fields that don't apply are hidden AND disabled. */
export default function PriceFields({ initial }: { initial: Init }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sel = document.getElementById("f-pricing_model") as HTMLSelectElement | null;
    const root = box.current; if (!sel || !root) return;
    const sync = () => {
      const m = sel.value;
      root.querySelectorAll<HTMLElement>("[data-models]").forEach((g) => {
        const on = (g.dataset.models ?? "").split(" ").includes(m);
        g.hidden = !on;
        g.querySelectorAll<HTMLInputElement>("input").forEach((i) => { i.disabled = !on; });
      });
    };
    sync(); sel.addEventListener("change", sync);
    return () => sel.removeEventListener("change", sync);
  }, []);
  const num = "input w-full sm:max-w-[14rem]";
  return (
    <div ref={box} className="card space-y-4 p-5" id="price-fields">
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wide">Prices</h2>
        <p className="mt-1 text-xs text-ink-muted">Shown on product cards, the product page and in search results. Prices are for display: the payment provider charges its own price. Checkout links, providers and plan features are managed in <b>Pricing</b>.</p>
      </div>
      <div data-models="subscription one_time lifetime" className="max-w-[14rem]">
        <label className="label" htmlFor="f-price_currency">Currency (ISO code)</label>
        <input id="f-price_currency" name="price_currency" list="price-currencies" defaultValue={initial.price_currency ?? "USD"} maxLength={3} className="input uppercase" dir="ltr" />
        <datalist id="price-currencies">{CURRENCIES.map((c) => <option key={c} value={c} />)}</datalist>
      </div>
      <div data-models="subscription" className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="f-price_monthly">Monthly price</label><input id="f-price_monthly" name="price_monthly" inputMode="decimal" defaultValue={initial.price_monthly ?? ""} placeholder="e.g. 19.99" className={num} dir="ltr" /></div>
        <div><label className="label" htmlFor="f-price_annual">Annual price</label><input id="f-price_annual" name="price_annual" inputMode="decimal" defaultValue={initial.price_annual ?? ""} placeholder="e.g. 199" className={num} dir="ltr" /></div>
        <p className="text-xs text-ink-muted sm:col-span-2">Fill one or both. Leave a price empty to not offer that billing period.</p>
      </div>
      <div data-models="one_time"><label className="label" htmlFor="f-price_one_time">One-time price</label><input id="f-price_one_time" name="price_one_time" inputMode="decimal" defaultValue={initial.price_one_time ?? ""} placeholder="e.g. 49" className={num} dir="ltr" /></div>
      <div data-models="lifetime"><label className="label" htmlFor="f-price_lifetime">Lifetime license price</label><input id="f-price_lifetime" name="price_lifetime" inputMode="decimal" defaultValue={initial.price_lifetime ?? ""} placeholder="e.g. 99" className={num} dir="ltr" /></div>
      <p data-models="free" className="text-sm text-ink-muted">No price needed: the website shows “Free” for this product.</p>
      <p data-models="contact" className="text-sm text-ink-muted">No price needed: the website shows “Contact for pricing” with a button to the contact form.</p>
    </div>
  );
}
