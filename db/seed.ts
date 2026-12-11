import "./env";
import postgres from "postgres";
import { categories, products } from "./content/products";
import { applyExtras } from "./content/product-extras";
import { faqs } from "./content/faqs";
import { pages } from "./content/pages";
import { hashPassword } from "../src/lib/crypto";

// SEED_REFRESH_CONTENT=1 re-applies the shipped product/page TEXT to an existing database (overwrites edits made in admin).
const REFRESH = process.env.SEED_REFRESH_CONTENT === "1";
applyExtras(products);

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
  const j = (v: unknown) => sql.json(v as any);

  for (const c of categories) {
    await sql`INSERT INTO categories (slug, sort, translations) VALUES (${c.slug}, ${c.sort}, ${j(c.translations)})
              ON CONFLICT (slug) DO NOTHING`;
  }
  for (const p of products) {
    const [cat] = await sql`SELECT id FROM categories WHERE slug = ${p.category}`;
    await sql`INSERT INTO products (slug, category_id, product_type, status, pricing_model, cta_mode, external_url, icon_key, accent, featured, published, sort, translations)
              VALUES (${p.slug}, ${cat.id}, ${p.product_type}, ${p.status}, ${p.pricing_model}, ${p.cta_mode}, ${p.external_url}, ${p.icon_key}, ${p.accent}, ${p.featured}, true, ${p.sort}, ${j(p.translations)})
              ON CONFLICT (slug) DO ${REFRESH ? sql`UPDATE SET translations = EXCLUDED.translations, updated_at = now()` : sql`NOTHING`}`;
  }
  if (REFRESH) await sql`DELETE FROM faqs`;
  const [{ count }] = await sql`SELECT count(*)::int AS count FROM faqs`;
  if (!count) {
    let i = 0;
    for (const f of faqs) {
      await sql`INSERT INTO faqs (topic, sort, translations) VALUES (${f.topic}, ${i++}, ${j({
        en: { q: f.en[0], a: f.en[1] }, fr: { q: f.fr[0], a: f.fr[1] }, ar: { q: f.ar[0], a: f.ar[1] } })})`;
    }
  }
  for (const pg of pages) {
    await sql`INSERT INTO pages (slug, kind, needs_confirmation, published, translations)
              VALUES (${pg.slug}, ${pg.kind}, ${pg.needs_confirmation}, true, ${j(pg.translations)})
              ON CONFLICT (slug) DO ${REFRESH ? sql`UPDATE SET translations = EXCLUDED.translations, needs_confirmation = EXCLUDED.needs_confirmation, updated_at = now()` : sql`NOTHING`}`;
  }
  await sql`INSERT INTO settings (key, value) VALUES ('contact', ${j({
    supportEmail: "support@smartmanager.me", businessEmail: "contact@millenniumtco.com", phone: "+216 27 67 97 97", location: "Tunisia" })})
    ON CONFLICT (key) DO NOTHING`;
  // Payment provider adapters are registered DISABLED. Nothing is activated without admin configuration.
  await sql`INSERT INTO payment_providers (key, display_name, enabled, secret_env_name)
            VALUES ('hosted-link', 'Hosted checkout (signed webhook)', false, 'PAY_HOSTED_WEBHOOK_SECRET') ON CONFLICT (key) DO NOTHING`;

  // Bootstrap first Super Admin from env (never hard-coded).
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL, pw = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (email && pw) {
    if (process.env.NODE_ENV === "production" && (pw.length < 14 || /ChangeMe/i.test(pw))) {
      throw new Error("Refusing to bootstrap production admin with a weak password.");
    }
    await sql`INSERT INTO users (email, password_hash, name, role, email_verified_at)
              VALUES (${email.toLowerCase()}, ${await hashPassword(pw)}, 'Administrator', 'super_admin', now())
              ON CONFLICT (lower(email)) DO NOTHING`;
    console.log(`Super admin ensured for ${email}`);
  }
  console.log("Seed complete.");
  await sql.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
