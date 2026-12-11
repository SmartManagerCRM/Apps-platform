// Re-applies the shipped product/page/FAQ text to an EXISTING database over Neon's HTTPS SQL endpoint
// (for environments where outbound TCP 5432 is blocked). Overwrites text edited in /admin.
// Usage: DATABASE_URL=postgres://... npx tsx db/sync-content-http.ts
import "./env";
import { products } from "./content/products";
import { applyExtras } from "./content/product-extras";
import { pages } from "./content/pages";
import { faqs } from "./content/faqs";

applyExtras(products);
const url = process.env.DATABASE_URL!;
const host = new URL(url.replace(/^postgres(ql)?:/, "http:")).host;
const q = (query: string, params: unknown[] = []) => ({ query, params });
const queries = [
  ...products.map((p: any) => q("UPDATE products SET translations = $1::jsonb, updated_at = now() WHERE slug = $2", [JSON.stringify(p.translations), p.slug])),
  ...pages.map((p: any) => q("UPDATE pages SET translations = $1::jsonb, needs_confirmation = $2, updated_at = now() WHERE slug = $3", [JSON.stringify(p.translations), p.needs_confirmation, p.slug])),
  q("DELETE FROM faqs"),
  ...faqs.map((f, i) => q("INSERT INTO faqs (topic, sort, translations) VALUES ($1, $2, $3::jsonb)", [f.topic, i, JSON.stringify({ en: { q: f.en[0], a: f.en[1] }, fr: { q: f.fr[0], a: f.fr[1] }, ar: { q: f.ar[0], a: f.ar[1] } })])),
];
async function main() {
  const r = await fetch(`https://${host}/sql`, { method: "POST", headers: { "Neon-Connection-String": url, "Content-Type": "application/json", "Neon-Batch-Isolation-Level": "Serializable" }, body: JSON.stringify({ queries }) });
  if (!r.ok) { console.error(r.status, (await r.text()).slice(0, 500)); process.exit(1); }
  console.log(`content synced: ${products.length} products, ${pages.length} pages, ${faqs.length} FAQs`);
}
main().catch((e) => { console.error(e); process.exit(1); });
