import type { Module } from "../session";

export type Opt = { value: string; label: string };
export type Field = {
  name: string; label: string; help?: string; required?: boolean; nullable?: boolean;
  type: "text" | "textarea" | "number" | "select" | "checkbox" | "url" | "color" | "datetime";
  options?: Opt[] | "categories" | "products" | "providers"; defaultValue?: string | number | boolean;
  min?: number; max?: number; integer?: boolean; // number fields
};
export type TField = { key: string; label: string; kind: "text" | "textarea" | "body" | "lines" | "pairs" | "faq"; help?: string };
export type Resource = {
  key: string; table: string; module: Module; title: string; singular: string;
  columns: { key: string; label: string }[]; select: string; orderBy: string; where?: string;
  /** product form shows the price fields (written into the standard pricing plans) */ pricing?: boolean;
  fields: Field[]; translated?: TField[]; translatedColumn?: string; canDelete?: boolean; touch?: boolean; extra?: "downloadVersions";
  description?: string;
};

const o = (...v: string[]): Opt[] => v.map((x) => ({ value: x, label: x }));
export const ICONS = ["bot", "chat", "clinic", "star", "coins", "cube", "cloud", "layers", "bolt", "shield", "cart", "calendar", "chart", "headset", "mic", "rocket", "key"];
export const FAQ_TOPICS = ["purchases", "subscriptions", "downloads", "licensing", "account", "support", "refunds", "access"];

export const resources: Record<string, Resource> = {
  categories: {
    key: "categories", table: "categories", module: "categories", title: "Product categories", singular: "category",
    select: "id, slug, sort, translations->'en'->>'name' AS name", orderBy: "sort, slug", canDelete: true,
    columns: [{ key: "name", label: "Name (EN)" }, { key: "slug", label: "Slug" }, { key: "sort", label: "Order" }],
    fields: [{ name: "slug", label: "Slug", type: "text", required: true, help: "Lowercase letters, digits and dashes. Used in URLs and filters." }, { name: "sort", label: "Sort order", type: "number", defaultValue: 0 }],
    translated: [{ key: "name", label: "Name", kind: "text" }, { key: "description", label: "Description", kind: "text" }],
  },
  products: {
    key: "products", table: "products", module: "products", title: "Products", singular: "product", touch: true, canDelete: true, pricing: true,
    select: "p.id, p.slug, p.status, p.published, p.pricing_model, p.sort, p.translations->'en'->>'name' AS name, c.slug AS category, (SELECT string_agg(trim(trailing '.' from trim(trailing '0' from pl.price_amount::text)) || ' ' || pl.currency || CASE pl.billing_interval WHEN 'month' THEN '/mo' WHEN 'year' THEN '/yr' WHEN 'one_time' THEN ' once' ELSE ' lifetime' END, ' · ' ORDER BY pl.sort) FROM pricing_plans pl WHERE pl.product_id = p.id AND pl.published AND pl.price_amount IS NOT NULL) AS prices",
    orderBy: "p.sort, p.created_at", where: "", description: "Catalog entries. Status controls availability; nothing is assumed to be for sale until you configure plans and a checkout.",
    columns: [{ key: "name", label: "Name (EN)" }, { key: "category", label: "Category" }, { key: "status", label: "Status" }, { key: "pricing_model", label: "Pricing model" }, { key: "prices", label: "Prices" }, { key: "published", label: "Published" }],
    fields: [
      { name: "slug", label: "Slug", type: "text", required: true, help: "URL: /products/<slug>" },
      { name: "category_id", label: "Category", type: "select", options: "categories", nullable: true },
      { name: "product_type", label: "Product type", type: "select", options: o("ai", "saas", "web-app", "desktop", "mobile", "api"), required: true },
      { name: "status", label: "Availability status", type: "select", options: o("available", "beta", "coming_soon", "unavailable"), required: true },
      { name: "pricing_model", label: "Pricing model", type: "select", options: o("subscription", "one_time", "lifetime", "free", "contact"), required: true },
      { name: "cta_mode", label: "Main button", type: "select", options: o("learn", "visit", "checkout", "download", "contact"), required: true, help: "visit = open the independent product website; checkout = go to pricing plans; download = downloads section." },
      { name: "external_url", label: "Independent product website", type: "url", nullable: true, help: "https only. e.g. https://ai-agent.smartmanager.me/" },
      { name: "pricing_url", label: "Pricing page on that website", type: "url", nullable: true, help: "https only. The page's Pricing button opens it. Use {lang} for the language (en/fr/ar), e.g. https://ai-agent.smartmanager.me/{lang}/pricing" },
      { name: "trial_days", label: "Free trial (days)", type: "number", nullable: true, min: 1, max: 365, integer: true, help: "Leave empty for no trial. Shown as “Try it free for N days” on the product page." },
      { name: "activation_product_id", label: "App activation product ID", type: "text", nullable: true, help: "For installable apps: the product ID in the apps activation service (e.g. smartmanager.installments). Licenses created in Admin → Licenses then also unlock the app for that customer. Leave empty for products without an installable app." },
      { name: "icon_key", label: "Icon", type: "select", options: ICONS.map((x) => ({ value: x, label: x })), required: true },
      { name: "accent", label: "Accent colour", type: "color", defaultValue: "#3478F6" },
      { name: "checkout_provider_id", label: "Default payment provider", type: "select", options: "providers", nullable: true },
      { name: "featured", label: "Featured on the home page", type: "checkbox" },
      { name: "published", label: "Published on the website", type: "checkbox" },
      { name: "sort", label: "Sort order", type: "number", defaultValue: 0 },
    ],
    translated: [
      { key: "name", label: "Name", kind: "text" }, { key: "tagline", label: "Tagline", kind: "text" }, { key: "short", label: "Short description (cards)", kind: "textarea" },
      { key: "description", label: "Full description (blank line = new paragraph)", kind: "textarea" },
      { key: "features", label: "Features", kind: "lines", help: "One per line" }, { key: "benefits", label: "Benefits", kind: "lines", help: "One per line" },
      { key: "how", label: "How it works", kind: "pairs", help: "One step per line: Title :: Text" }, { key: "targets", label: "Target customers", kind: "lines", help: "One per line" },
      { key: "tech", label: "Technical information", kind: "lines", help: "One per line" }, { key: "faq", label: "FAQ", kind: "faq", help: "One per line: Question :: Answer" },
      { key: "seoTitle", label: "SEO title", kind: "text" }, { key: "seoDescription", label: "SEO description", kind: "textarea" },
    ],
  },
  plans: {
    key: "plans", table: "pricing_plans", module: "pricing", title: "Pricing & commercial models", singular: "plan", canDelete: true,
    select: "pl.id, pl.code, pl.billing_interval, pl.price_amount, pl.currency, pl.published, p.slug AS product, pr.key AS provider",
    orderBy: "p.slug, pl.sort", description: "Plans are managed per product. Leave the price empty to keep it unpublished. A plan can be bought only when it is published, has a checkout URL and its provider is enabled.",
    columns: [{ key: "product", label: "Product" }, { key: "code", label: "Code" }, { key: "billing_interval", label: "Billing" }, { key: "price_amount", label: "Price" }, { key: "currency", label: "Cur." }, { key: "provider", label: "Provider" }, { key: "published", label: "Published" }],
    fields: [
      { name: "product_id", label: "Product", type: "select", options: "products", required: true },
      { name: "code", label: "Plan code", type: "text", required: true, help: "Unique per product, e.g. monthly, annual, lifetime" },
      { name: "billing_interval", label: "Billing interval", type: "select", options: o("month", "year", "one_time", "lifetime"), required: true },
      { name: "price_amount", label: "Price (display only; the provider charges its own price)", type: "number", nullable: true },
      { name: "currency", label: "Currency (ISO)", type: "text", defaultValue: "USD", required: true },
      { name: "provider_id", label: "Payment provider", type: "select", options: "providers", nullable: true },
      { name: "checkout_url", label: "Hosted checkout URL", type: "url", nullable: true, help: "https only" },
      { name: "provider_product_ref", label: "Provider product reference", type: "text", nullable: true },
      { name: "issues_license", label: "Issue a license key after payment", type: "checkbox" },
      { name: "license_max_activations", label: "Max device activations", type: "number", defaultValue: 1 },
      { name: "published", label: "Published", type: "checkbox" }, { name: "sort", label: "Sort order", type: "number", defaultValue: 0 },
    ],
    translated: [{ key: "name", label: "Plan name", kind: "text" }, { key: "description", label: "Description", kind: "textarea" }, { key: "features", label: "Included features", kind: "lines", help: "One per line" }],
  },
  media: {
    key: "media", table: "product_media", module: "media", title: "Screenshots & media", singular: "media item", canDelete: true,
    select: "m.id, m.kind, m.url, m.sort, p.slug AS product", orderBy: "p.slug, m.sort", description: "Use https image URLs (or files you host under /media). Videos: direct .mp4/.webm links play inline; other links open in a new tab.",
    columns: [{ key: "product", label: "Product" }, { key: "kind", label: "Kind" }, { key: "url", label: "URL" }, { key: "sort", label: "Order" }],
    fields: [
      { name: "product_id", label: "Product", type: "select", options: "products", required: true },
      { name: "kind", label: "Kind", type: "select", options: o("screenshot", "demo-video", "logo"), required: true },
      { name: "url", label: "URL", type: "url", required: true }, { name: "sort", label: "Sort order", type: "number", defaultValue: 0 },
    ],
    translatedColumn: "alt", translated: [{ key: "text", label: "Alt text", kind: "text" }],
  },
  faqs: {
    key: "faqs", table: "faqs", module: "faq", title: "FAQ", singular: "question", canDelete: true,
    select: "id, topic, sort, published, translations->'en'->>'q' AS q", orderBy: "sort, id",
    columns: [{ key: "q", label: "Question (EN)" }, { key: "topic", label: "Topic" }, { key: "sort", label: "Order" }, { key: "published", label: "Published" }],
    fields: [{ name: "topic", label: "Topic", type: "select", options: FAQ_TOPICS.map((x) => ({ value: x, label: x })), required: true }, { name: "sort", label: "Sort order", type: "number", defaultValue: 0 }, { name: "published", label: "Published", type: "checkbox", defaultValue: true }],
    translated: [{ key: "q", label: "Question", kind: "text" }, { key: "a", label: "Answer", kind: "textarea" }],
  },
  pages: {
    key: "pages", table: "pages", module: "pages", title: "Website pages", singular: "page", touch: true, canDelete: true,
    select: "id, slug, kind, published, needs_confirmation, translations->'en'->>'title' AS title, updated_at", orderBy: "kind, slug", where: "kind <> 'legal'",
    description: "About Us and custom pages. Supports a small markdown subset: ## headings, - lists, **bold**, [links](https://…).",
    columns: [{ key: "title", label: "Title (EN)" }, { key: "slug", label: "Slug" }, { key: "kind", label: "Kind" }, { key: "published", label: "Published" }],
    fields: [{ name: "slug", label: "Slug", type: "text", required: true }, { name: "kind", label: "Kind", type: "select", options: o("about", "custom"), required: true }, { name: "published", label: "Published", type: "checkbox", defaultValue: true }],
    translated: [{ key: "title", label: "Title", kind: "text" }, { key: "body", label: "Content", kind: "body" }, { key: "seoTitle", label: "SEO title", kind: "text" }, { key: "seoDescription", label: "SEO description", kind: "textarea" }],
  },
  legal: {
    key: "legal", table: "pages", module: "legal", title: "Legal pages", singular: "legal page", touch: true,
    select: "id, slug, kind, published, needs_confirmation, translations->'en'->>'title' AS title, updated_at", orderBy: "slug", where: "kind = 'legal'",
    description: "Draft templates. Replace every [CONFIRM] item with company-approved text, then untick “Needs company confirmation”.",
    columns: [{ key: "title", label: "Title (EN)" }, { key: "slug", label: "Slug" }, { key: "needs_confirmation", label: "Needs confirmation" }, { key: "published", label: "Published" }],
    fields: [{ name: "slug", label: "Slug", type: "text", required: true }, { name: "published", label: "Published", type: "checkbox", defaultValue: true }, { name: "needs_confirmation", label: "Needs company confirmation (shows a notice on the page)", type: "checkbox" }],
    translated: [{ key: "title", label: "Title", kind: "text" }, { key: "body", label: "Content", kind: "body" }, { key: "seoTitle", label: "SEO title", kind: "text" }, { key: "seoDescription", label: "SEO description", kind: "textarea" }],
  },
  downloads: {
    key: "downloads", table: "downloads", module: "downloads", title: "Downloads & versions", singular: "download", canDelete: true, extra: "downloadVersions",
    select: "d.id, d.slug, d.access, d.published, p.slug AS product, (SELECT count(*) FROM download_versions v WHERE v.download_id = d.id)::int AS versions", orderBy: "p.slug, d.slug",
    description: "A download groups the versions of one package. Access: public (no sign-in), purchase (needs an active purchase), license (needs an active license).",
    columns: [{ key: "product", label: "Product" }, { key: "slug", label: "Slug" }, { key: "access", label: "Access" }, { key: "versions", label: "Versions" }, { key: "published", label: "Published" }],
    fields: [
      { name: "product_id", label: "Product", type: "select", options: "products", required: true }, { name: "slug", label: "Slug", type: "text", required: true },
      { name: "access", label: "Who can download", type: "select", options: o("public", "purchase", "license"), required: true }, { name: "published", label: "Published", type: "checkbox" },
    ],
    translated: [{ key: "title", label: "Title", kind: "text" }, { key: "description", label: "Description", kind: "textarea" }],
  },
  licenses: {
    key: "licenses", table: "licenses", module: "licenses", title: "License records", singular: "license",
    select: "l.id, l.license_key, l.license_type, l.status, l.email, l.expires_at, l.max_activations, l.activation_sync, p.slug AS product", orderBy: "l.created_at DESC",
    description: "Licenses are normally issued automatically after verified payment. Manual records are for support cases and are audited.",
    columns: [{ key: "license_key", label: "Key" }, { key: "product", label: "Product" }, { key: "email", label: "Email" }, { key: "license_type", label: "Type" }, { key: "status", label: "Status" }, { key: "expires_at", label: "Expires" }, { key: "activation_sync", label: "App activation" }],
    fields: [
      { name: "product_id", label: "Product", type: "select", options: "products", required: true }, { name: "email", label: "Customer email", type: "text", required: true },
      { name: "license_type", label: "License type", type: "select", required: true, defaultValue: "lifetime",
        help: "Lifetime: never expires. Limited time: expires on the date below. Subscription: valid while the customer's subscription for this product is active (linked automatically by email).",
        options: [{ value: "lifetime", label: "Lifetime license — never expires" }, { value: "limited", label: "Limited-time license — expires on a date" }, { value: "subscription", label: "Subscription license — valid while the subscription is active" }] },
      { name: "status", label: "Status", type: "select", options: o("active", "revoked", "expired"), required: true }, { name: "max_activations", label: "Max device activations", type: "number", defaultValue: 1 },
      { name: "expires_at", label: "Expires at", type: "datetime", nullable: true, help: "Required for limited-time licenses. Ignored for lifetime licenses. For subscription licenses it is only used until the subscription is linked." },
    ],
  },
};

// ---------- form <-> JSON codecs for translated fields ----------
export const encodeT = (kind: TField["kind"], v: any): string => {
  if (v == null) return "";
  if (kind === "lines") return (v as string[]).join("\n");
  if (kind === "pairs") return (v as { title: string; text: string }[]).map((x) => `${x.title} :: ${x.text}`).join("\n");
  if (kind === "faq") return (v as { q: string; a: string }[]).map((x) => `${x.q} :: ${x.a}`).join("\n");
  return String(v);
};
export const decodeT = (kind: TField["kind"], raw: string): any => {
  const s = raw.replace(/\r/g, "");
  if (kind === "lines") return s.split("\n").map((x) => x.trim()).filter(Boolean);
  if (kind === "pairs") return s.split("\n").map((l) => l.split("::")).filter((p) => p[0]?.trim()).map((p) => ({ title: p[0].trim(), text: p.slice(1).join("::").trim() }));
  if (kind === "faq") return s.split("\n").map((l) => l.split("::")).filter((p) => p[0]?.trim()).map((p) => ({ q: p[0].trim(), a: p.slice(1).join("::").trim() }));
  return s.trim();
};
