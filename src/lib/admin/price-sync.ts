import { sql } from "../db";
import { MODEL_INTERVALS, STANDARD_PLANS, parsePrice, type Interval, type PricingModel } from "../pricing";

export type ParsedPrices = { error?: string; currency: string; amounts: Record<Interval, number | null> };
const LABEL: Record<Interval, string> = { month: "Monthly price", year: "Annual price", one_time: "One-time price", lifetime: "Lifetime price" };

/** Validates the price fields of the product form for the chosen pricing model. Fields that don't apply to the model are ignored. */
export function parseProductPrices(fd: FormData, model: string): ParsedPrices {
  const allowed = MODEL_INTERVALS[model as PricingModel] ?? [];
  const amounts: Record<Interval, number | null> = { month: null, year: null, one_time: null, lifetime: null };
  const currency = String(fd.get("price_currency") ?? "").trim().toUpperCase() || "USD";
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "Currency must be a 3-letter ISO code (for example USD, EUR or TND)", currency, amounts };
  for (const sp of STANDARD_PLANS) {
    if (!allowed.includes(sp.interval)) continue;
    const v = parsePrice(String(fd.get(sp.field) ?? ""));
    if (Number.isNaN(v)) return { error: `${LABEL[sp.interval]} must be a positive amount with at most 2 decimals (maximum 10,000,000)`, currency, amounts };
    amounts[sp.interval] = v;
  }
  return { currency, amounts };
}

/**
 * Writes the entered prices into the product's STANDARD plans (monthly / annual / one-time / lifetime):
 * a price creates or updates and publishes the plan; an empty or not-applicable price unpublishes it (its checkout settings are kept).
 * Plans with any other code, and all checkout / provider / feature settings, are never modified.
 */
export async function syncProductPrices(productId: string, parsed: ParsedPrices) {
  await sql.begin(async (tx: any) => {
    for (const sp of STANDARD_PLANS) {
      const amount = parsed.amounts[sp.interval];
      const [ex] = await tx`SELECT id FROM pricing_plans WHERE product_id = ${productId} AND code = ${sp.code}`;
      if (amount != null) {
        if (ex) await tx`UPDATE pricing_plans SET price_amount = ${amount}, currency = ${parsed.currency}, billing_interval = ${sp.interval}, published = true WHERE id = ${ex.id}`;
        else await tx`INSERT INTO pricing_plans (product_id, code, billing_interval, price_amount, currency, published, sort, translations)
          VALUES (${productId}, ${sp.code}, ${sp.interval}, ${amount}, ${parsed.currency}, true, ${sp.sort}, ${tx.json({ en: { name: sp.names.en }, fr: { name: sp.names.fr }, ar: { name: sp.names.ar } })})`;
      } else if (ex) await tx`UPDATE pricing_plans SET published = false, currency = ${parsed.currency} WHERE id = ${ex.id}`;
    }
  });
}

/** Current prices for the form: published standard plans only (an unpublished/cleared price is not resurrected). */
export async function loadProductPrices(productId: string): Promise<Record<string, string | number | null>> {
  const rows = await sql`SELECT code, price_amount, currency FROM pricing_plans WHERE product_id = ${productId} AND published AND price_amount IS NOT NULL AND code IN ${sql(STANDARD_PLANS.map((p) => p.code))}`;
  const out: Record<string, string | number | null> = { price_currency: rows[0]?.currency ?? null };
  for (const sp of STANDARD_PLANS) { const r = rows.find((x) => x.code === sp.code); out[sp.field] = r ? Number(r.price_amount) : null; }
  return out;
}
