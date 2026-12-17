"use server";
import { redirect } from "next/navigation";
import { sql, Row } from "@/lib/db";
import { requireStaff, STAFF_ROLES } from "@/lib/session";
import { audit } from "@/lib/audit";
import { resources, decodeT, type Field } from "@/lib/admin/resources";
import { locales, isLocale } from "@/lib/i18n/config";
import { revalidatePath } from "next/cache";
import { parseProductPrices, syncProductPrices } from "@/lib/admin/price-sync";
import { clearKnowledgeCache } from "@/lib/assistant-knowledge";
import { baseDicts, flatten, clearOverridesCache } from "@/lib/i18n";

/** Public pages are cached (ISR); purge them as soon as an admin changes content so edits show up immediately. */
const purge = () => { revalidatePath("/", "layout"); clearKnowledgeCache(); };
import { hashPassword, randomToken } from "@/lib/crypto";
import { sendReset } from "@/lib/auth";
import { adapterKeys } from "@/lib/payments/registry";
import { removeFile } from "@/lib/storage";
import { syncLicenseEntitlement } from "@/lib/license-sync";
import { syncLicenseToActivation, type ActivationResult } from "@/lib/activation-sync";
import { loadAppProducts } from "@/lib/activation";

const UUID = /^[0-9a-f-]{36}$/i;
const back = (path: string, q: string) => redirect(`${path}${path.includes("?") ? "&" : "?"}${q}`);
const msg = (e: unknown) => {
  const m = e as { code?: string; message?: string; constraint_name?: string };
  if (m?.code === "23505") return "A record with the same unique value already exists.";
  if (m?.code === "23514") return "A value violates a rule (check the selected options).";
  if (m?.code === "23503") return "This record is still referenced elsewhere.";
  return m?.message?.slice(0, 160) ?? "Unexpected error";
};

async function optionValues(f: Field): Promise<string[] | null> {
  if (Array.isArray(f.options)) return f.options.map((x) => x.value);
  const t = f.options === "categories" ? "categories" : f.options === "products" ? "products" : f.options === "providers" ? "payment_providers" : null;
  return t ? (await sql`SELECT id FROM ${sql(t)}`).map((r) => r.id as string) : null;
}

// ------------------------------------------------------------------ generic CRUD
export async function saveResource(key: string, id: string, fd: FormData) {
  try {
  const r = resources[key];
  if (!r) throw new Error("unknown resource");
  const user = await requireStaff(r.module);
  const isNew = id === "new";
  if (!isNew && !UUID.test(id)) return back(`/admin/r/${key}`, "error=Invalid+id");
  const here = `/admin/r/${key}/${id}`;
  const values: Record<string, any> = {};

  for (const f of r.fields) {
    const raw = String(fd.get(f.name) ?? "").trim();
    if (f.type === "checkbox") { values[f.name] = fd.get(f.name) === "on"; continue; }
    if (raw === "") {
      if (f.required && !(key === "licenses" && f.name === "license_key")) return back(here, `error=${encodeURIComponent(f.label + " is required")}`);
      values[f.name] = f.nullable || f.type === "datetime" || f.type === "url" ? null : f.type === "number" ? (f.defaultValue ?? 0) : f.defaultValue ?? "";
      if (f.type === "select" && !f.nullable) values[f.name] = null;
      continue;
    }
    if (f.type === "number") {
      const n = Number(raw); if (!Number.isFinite(n)) return back(here, `error=${encodeURIComponent(f.label + " must be a number")}`);
      if ((f.integer && !Number.isInteger(n)) || (f.min != null && n < f.min) || (f.max != null && n > f.max)) return back(here, `error=${encodeURIComponent(f.label + " must be " + (f.integer ? "a whole number" : "a number") + (f.min != null && f.max != null ? ` between ${f.min} and ${f.max}` : ""))}`);
      values[f.name] = n;
    }
    else if (f.type === "url") {
      const ok = /^https:\/\/[^\s]+$/i.test(raw) || (key === "media" && /^\/media\/[A-Za-z0-9._/-]+$/.test(raw));
      if (!ok) return back(here, `error=${encodeURIComponent(f.label + " must be an https:// URL")}`);
      values[f.name] = raw;
    } else if (f.type === "select") {
      const allowed = await optionValues(f);
      if (allowed && !allowed.includes(raw)) return back(here, `error=${encodeURIComponent("Invalid value for " + f.label)}`);
      values[f.name] = raw;
    } else if (f.type === "datetime") { const d = new Date(raw); if (isNaN(+d)) return back(here, "error=Invalid+date"); values[f.name] = d; }
    else if (f.type === "color") { if (!/^#[0-9a-f]{6}$/i.test(raw)) return back(here, "error=Invalid+colour"); values[f.name] = raw; }
    else values[f.name] = raw;
    if (f.name === "slug" && !/^[a-z0-9][a-z0-9-]*$/.test(raw)) return back(here, "error=Slug+must+be+lowercase+letters%2C+digits+and+dashes");
    if (f.name === "email") values[f.name] = raw.toLowerCase();
    if (f.name === "code" && !/^[a-z0-9][a-z0-9_-]*$/i.test(raw)) return back(here, "error=Invalid+plan+code");
    if (f.name === "currency" && !/^[A-Za-z]{3}$/.test(raw)) return back(here, "error=Currency+must+be+a+3-letter+ISO+code");
  }
  if (values.currency) values.currency = String(values.currency).toUpperCase();
  // Product prices are validated BEFORE anything is saved, so a bad price never leaves a half-saved product.
  const prices = key === "products" ? parseProductPrices(fd, String(values.pricing_model)) : null;
  if (prices?.error) return back(here, `error=${encodeURIComponent(prices.error)}`);

  if (r.translated) {
    const col = r.translatedColumn ?? "translations";
    const existing = isNew ? {} : ((await sql<Row[]>`SELECT ${sql(col)} AS t FROM ${sql(r.table)} WHERE id = ${id}`)[0]?.t ?? {});
    const tr: Record<string, any> = { ...existing };
    for (const l of locales) {
      const obj: Record<string, any> = { ...(existing[l] ?? {}) };
      for (const tf of r.translated) {
        const val = decodeT(tf.kind, String(fd.get(`tr.${l}.${tf.key}`) ?? ""));
        if (val === "" || (Array.isArray(val) && !val.length)) delete obj[tf.key]; else obj[tf.key] = val;
      }
      tr[l] = obj;
    }
    if (!tr.en || !Object.keys(tr.en).length) return back(here, "error=English+content+is+required");
    values[col] = sql.json(tr);
  }
  if (r.touch) values.updated_at = new Date();
  if (key === "licenses") {
    const type = String(values.license_type);
    if (type === "lifetime") { values.expires_at = null; values.subscription_id = null; }
    else if (type === "limited") {
      if (!values.expires_at) return back(here, "error=Expires+at+is+required+for+a+limited-time+license");
      if (isNew && values.status === "active" && +values.expires_at <= Date.now()) return back(here, "error=Expires+at+must+be+in+the+future+for+a+new+active+license");
      values.subscription_id = null;
    } else if (type === "subscription") {
      const [sub] = await sql<Row[]>`SELECT id FROM subscriptions WHERE product_id = ${values.product_id} AND lower(email) = ${String(values.email).toLowerCase()} ORDER BY (status = 'active') DESC, created_at DESC LIMIT 1`;
      values.subscription_id = sub?.id ?? null;
    }
  }
  // Every installable app (download button) is connected to the apps activation service from the start: the product ID defaults to smartmanager.<slug>.
  let appConnected = false;
  if (key === "products" && values.cta_mode === "download" && !values.activation_product_id) {
    values.activation_product_id = `smartmanager.${String(values.slug).replace(/^smartmanager-/, "")}`; appConnected = true;
  }
  if (key === "licenses" && isNew) {
    const { generateLicenseKey } = await import("@/lib/crypto");
    values.license_key = generateLicenseKey();
  }

  let savedId = id;
  try {
    const cols = Object.keys(values);
    if (isNew) [{ id: savedId }] = await sql`INSERT INTO ${sql(r.table)} ${sql(values as any, ...cols)} RETURNING id`;
    else await sql`UPDATE ${sql(r.table)} SET ${sql(values as any, ...cols)} WHERE id = ${id}`;
  } catch (e) { return back(here, `error=${encodeURIComponent(msg(e))}`); }
  if (prices) {
    try { await syncProductPrices(savedId, prices); } catch (e) { return back(`/admin/r/${key}/${savedId}`, `error=${encodeURIComponent("Product saved, but its prices could not be saved: " + msg(e))}`); }
    await audit(user.id, "products.prices", r.table, savedId, { model: values.pricing_model, currency: prices.currency, amounts: prices.amounts });
  }
  await audit(user.id, isNew ? `${key}.create` : `${key}.update`, r.table, savedId);
  if (key === "products" && values.activation_product_id) {
    // Check the ID exists in the activation service (when it is reachable) so a typo or a not-yet-registered app is caught at once.
    const list = await loadAppProducts();
    const known = list.ok ? list.products.some((p) => p.id === values.activation_product_id) : null;
    const note = known === false
      ? `Product saved. App activation product ID "${values.activation_product_id}"${appConnected ? " (set automatically)" : ""} was NOT found in the activation service: register the app there first (see docs/ENVIRONMENT.md), otherwise licenses cannot unlock it.`
      : `Product saved and connected to the apps activation service as "${values.activation_product_id}"${appConnected ? " (set automatically)" : ""}: licenses created in Admin → Licenses will unlock the app.`;
    return back(`/admin/r/${key}/${savedId}`, `saved=1&note=${encodeURIComponent(note)}`);
  }
  if (key === "licenses") {
    // Activate the app for the customer: the license gets a matching entitlement (My Products, downloads, access link).
    let sync: Awaited<ReturnType<typeof syncLicenseEntitlement>> = null;
    try { sync = await syncLicenseEntitlement(savedId); } catch (e) { return back(`/admin/r/${key}/${savedId}`, `error=${encodeURIComponent("License saved, but the app could not be activated: " + msg(e))}`); }
    await audit(user.id, "license.activate", "licenses", savedId, { activated: sync?.activated ?? false, accountLinked: sync?.accountLinked ?? false });
    const app = await syncLicenseToActivation(savedId);
    if (app.state !== "skipped" || app.detail) await audit(user.id, "license.activate_app", "licenses", savedId, { state: app.state, detail: app.detail ?? null });
    const note = (!sync ? "" : !sync.activated ? "License saved. It is not active, so the app is not available to the customer."
      : sync.accountLinked ? "License saved and the app is activated: it now appears in the customer's My Products and Downloads."
      : "License saved and the app is activated for that email. It appears in My Products as soon as the customer signs in with that (verified) email address.") + appNote(app);
    return back(`/admin/r/${key}/${savedId}`, `saved=1${note ? `&note=${encodeURIComponent(note)}` : ""}`);
  }
  return back(`/admin/r/${key}/${savedId}`, "saved=1");
  } finally { purge(); }
}

export async function deleteResource(key: string, id: string) {
  try {
  const r = resources[key];
  if (!r?.canDelete || !UUID.test(id)) return;
  const user = await requireStaff(r.module);
  if (key === "downloads") {
    const files = await sql`SELECT file_key FROM download_versions WHERE download_id = ${id} AND file_key IS NOT NULL`;
    files.forEach((f) => removeFile(f.file_key));
  }
  try { await sql`DELETE FROM ${sql(r.table)} WHERE id = ${id}`; } catch (e) { return back(`/admin/r/${key}`, `error=${encodeURIComponent(msg(e))}`); }
  await audit(user.id, `${key}.delete`, r.table, id);
  return back(`/admin/r/${key}`, "deleted=1");
  } finally { purge(); }
}

// ------------------------------------------------------------------ download versions
export async function saveVersion(downloadId: string, versionId: string, fd: FormData) {
  try {
  const user = await requireStaff("downloads");
  const here = `/admin/r/downloads/${downloadId}`;
  if (!UUID.test(downloadId)) return;
  const version = String(fd.get("version") ?? "").trim(), os = String(fd.get("os") ?? "");
  const ext = String(fd.get("external_url") ?? "").trim() || null;
  if (!version || !/^[A-Za-z0-9._+-]{1,40}$/.test(version)) return back(here, "error=Invalid+version");
  if (!["windows", "macos", "linux", "android", "ios", "web"].includes(os)) return back(here, "error=Invalid+OS");
  if (ext && !/^https:\/\//i.test(ext)) return back(here, "error=External+URL+must+be+https");
  const notes: Record<string, any> = {};
  for (const l of locales) { const t = String(fd.get(`notes.${l}`) ?? "").trim(); if (t) notes[l] = { text: t }; }
  const published = fd.get("published") === "on";
  const date = String(fd.get("release_date") ?? "") || new Date().toISOString().slice(0, 10);
  try {
    if (versionId === "new") {
      await sql`INSERT INTO download_versions (download_id, version, os, min_os_version, external_url, release_notes, release_date, published)
        VALUES (${downloadId}, ${version}, ${os}, ${String(fd.get("min_os_version") ?? "").trim() || null}, ${ext}, ${sql.json(notes)}, ${date}, false)`;
      await audit(user.id, "download_version.create", "download_versions", downloadId, { version, os });
      return back(here, "saved=1&note=Version+created.+Upload+the+file%2C+then+publish.");
    }
    await sql`UPDATE download_versions SET version = ${version}, os = ${os}, min_os_version = ${String(fd.get("min_os_version") ?? "").trim() || null},
      external_url = ${ext}, release_notes = ${sql.json(notes)}, release_date = ${date}, published = ${published} WHERE id = ${versionId} AND download_id = ${downloadId}`;
    await audit(user.id, "download_version.update", "download_versions", versionId, { published });
  } catch (e) { return back(here, `error=${encodeURIComponent(msg(e).includes("rule") ? "Cannot publish without an uploaded file or an external store URL." : msg(e))}`); }
  return back(here, "saved=1");
  } finally { purge(); }
}
export async function deleteVersion(downloadId: string, versionId: string) {
  try {
  const user = await requireStaff("downloads");
  const [v] = await sql`DELETE FROM download_versions WHERE id = ${versionId} AND download_id = ${downloadId} RETURNING file_key`;
  if (v?.file_key) removeFile(v.file_key);
  await audit(user.id, "download_version.delete", "download_versions", versionId);
  return back(`/admin/r/downloads/${downloadId}`, "saved=1");
  } finally { purge(); }
}

// ------------------------------------------------------------------ customers / messages
export async function setUserStatus(id: string, status: "active" | "suspended") {
  const user = await requireStaff("customers");
  if (!UUID.test(id) || id === user.id) return;
  await sql`UPDATE users SET status = ${status} WHERE id = ${id} AND role = 'customer'`;
  if (status === "suspended") await sql`DELETE FROM sessions WHERE user_id = ${id}`;
  await audit(user.id, `customer.${status}`, "users", id);
  return back(`/admin/customers/${id}`, "saved=1");
}
export async function processDeletion(id: string) {
  const user = await requireStaff("customers");
  if (!UUID.test(id)) return;
  const [u] = await sql`SELECT id FROM users WHERE id = ${id} AND role = 'customer' AND deletion_requested_at IS NOT NULL`;
  if (!u) return back(`/admin/customers/${id}`, "error=No+deletion+request+on+this+account");
  await sql.begin(async (tx: any) => {
    await tx`UPDATE users SET status = 'deleted', email = ${`deleted-${id}@deleted.invalid`}, name = '', password_hash = NULL, google_sub = NULL WHERE id = ${id}`;
    await tx`DELETE FROM sessions WHERE user_id = ${id}`;
    await tx`UPDATE contact_messages SET name = '', email = 'deleted@deleted.invalid' WHERE lower(email) = (SELECT lower(email) FROM users WHERE id = ${id})`;
  });
  await audit(user.id, "customer.deletion_processed", "users", id);
  return back(`/admin/customers`, "saved=1");
}
export async function setMessageStatus(id: string, status: string) {
  const user = await requireStaff("messages");
  if (!UUID.test(id) || !["new", "read", "resolved", "spam"].includes(status)) return;
  await sql`UPDATE contact_messages SET status = ${status} WHERE id = ${id}`;
  await audit(user.id, "message.status", "contact_messages", id, { status });
  return back("/admin/messages", "saved=1");
}
export async function deleteMessage(id: string) {
  const user = await requireStaff("messages");
  if (!UUID.test(id)) return;
  await sql`DELETE FROM contact_messages WHERE id = ${id}`;
  await audit(user.id, "message.delete", "contact_messages", id);
  return back("/admin/messages", "deleted=1");
}
/** Admin message about the installable app (apps activation service). */
function appNote(a: ActivationResult): string {
  switch (a.state) {
    case "synced": return " The installable app is unlocked for the customer too (apps activation service).";
    case "revoked": return " The installable app is not unlocked (license is not active).";
    case "not_configured": return " The installable app was NOT unlocked: the apps activation service write token (ACTIVATION_ADMIN_TOKEN) is not configured.";
    case "failed": return ` The installable app could NOT be unlocked (${a.detail}). The license is saved; use Save again to retry, or grant it in the activation console.`;
    default: return a.detail === "no_mapping" ? " This is an installable product but it has no App activation product ID (Admin → Products), so the app is NOT unlocked by this license." : "";
  }
}

export async function revokeLicense(id: string) {
  const user = await requireStaff("licenses");
  if (!UUID.test(id)) return;
  await sql`UPDATE licenses SET status = 'revoked' WHERE id = ${id}`;
  await syncLicenseEntitlement(id); // the app stops being available to the customer too
  const app = await syncLicenseToActivation(id); if (app.state !== "skipped") await audit(user.id, "license.revoke_app", "licenses", id, { state: app.state, detail: app.detail ?? null });
  await audit(user.id, "license.revoke", "licenses", id);
  return back("/admin/r/licenses", "saved=1");
}

// ------------------------------------------------------------------ settings / translations
export async function saveContactSettings(fd: FormData) {
  try {
  const user = await requireStaff("settings");
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const v = { supportEmail: g("supportEmail"), businessEmail: g("businessEmail"), phone: g("phone"), location: g("location") };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.supportEmail) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.businessEmail)) return back("/admin/settings", "error=Invalid+email");
  await sql`INSERT INTO settings (key, value) VALUES ('contact', ${sql.json(v)}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
  await audit(user.id, "settings.contact", "settings", "contact");
  return back("/admin/settings", "saved=1");
  } finally { purge(); }
}

export async function saveUiStrings(locale: string, section: string, fd: FormData) {
  try {
  const user = await requireStaff("languages");
  if (!isLocale(locale)) return;
  const base = flatten(baseDicts[locale]);
  let n = 0;
  for (const [name, raw] of fd.entries()) {
    if (!name.startsWith("k:")) continue;
    const key = name.slice(2);
    if (!(key in base)) continue;
    const val = String(raw).trim();
    if (!val || val === base[key]) await sql`DELETE FROM ui_overrides WHERE locale = ${locale} AND key = ${key}`;
    else { await sql`INSERT INTO ui_overrides (locale, key, value) VALUES (${locale}, ${key}, ${val.slice(0, 2000)}) ON CONFLICT (locale, key) DO UPDATE SET value = EXCLUDED.value`; n++; }
  }
  clearOverridesCache();
  await audit(user.id, "ui_strings.save", "ui_overrides", locale, { section });
  void n;
  return back(`/admin/translations?locale=${locale}&section=${encodeURIComponent(section)}`, "saved=1");
  } finally { purge(); }
}

// ------------------------------------------------------------------ payment providers
export async function saveProvider(id: string, fd: FormData) {
  const user = await requireStaff("payments");
  if (!UUID.test(id)) return;
  const env = String(fd.get("secret_env_name") ?? "").trim() || null;
  if (env && !/^[A-Z][A-Z0-9_]{2,60}$/.test(env)) return back("/admin/payments", "error=Env+var+name+must+be+UPPER_SNAKE_CASE");
  let enabled = fd.get("enabled") === "on";
  if (enabled && !(env && process.env[env])) { enabled = false; await audit(user.id, "provider.enable_blocked", "payment_providers", id); return back("/admin/payments", "error=Cannot+enable%3A+the+webhook+secret+environment+variable+is+not+set+on+the+server."); }
  await sql`UPDATE payment_providers SET display_name = ${String(fd.get("display_name") ?? "").trim() || "Provider"}, secret_env_name = ${env}, enabled = ${enabled} WHERE id = ${id}`;
  await audit(user.id, "provider.update", "payment_providers", id, { enabled });
  return back("/admin/payments", "saved=1");
}
export async function createProvider(fd: FormData) {
  const user = await requireStaff("payments");
  const key = String(fd.get("key") ?? "");
  if (!adapterKeys().includes(key)) return back("/admin/payments", "error=Unknown+adapter");
  await sql`INSERT INTO payment_providers (key, display_name, enabled) VALUES (${key}, ${String(fd.get("display_name") ?? key).trim() || key}, false) ON CONFLICT (key) DO NOTHING`;
  await audit(user.id, "provider.create", "payment_providers", key);
  return back("/admin/payments", "saved=1");
}

// ------------------------------------------------------------------ staff management (super admin)
export async function createStaff(fd: FormData) {
  const user = await requireStaff("users");
  const email = String(fd.get("email") ?? "").trim().toLowerCase(), name = String(fd.get("name") ?? "").trim(), role = String(fd.get("role") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || !STAFF_ROLES.includes(role)) return back("/admin/users", "error=Invalid+input");
  try {
    const [u] = await sql<Row[]>`INSERT INTO users (email, name, role, password_hash, email_verified_at) VALUES (${email}, ${name}, ${role}, ${await hashPassword(randomToken(24))}, now()) RETURNING id, email, name`;
    await sendReset(u as any, "en"); // staff set their own password through the reset link
    await audit(user.id, "staff.create", "users", u.id, { role });
  } catch (e) { return back("/admin/users", `error=${encodeURIComponent(msg(e))}`); }
  return back("/admin/users", "saved=1");
}
export async function updateStaff(id: string, fd: FormData) {
  const user = await requireStaff("users");
  const role = String(fd.get("role") ?? ""), status = String(fd.get("status") ?? "");
  if (!UUID.test(id) || id === user.id || ![...STAFF_ROLES, "customer"].includes(role) || !["active", "suspended"].includes(status)) return back("/admin/users", "error=Not+allowed");
  await sql`UPDATE users SET role = ${role}, status = ${status} WHERE id = ${id}`;
  if (status !== "active" || role === "customer") await sql`DELETE FROM sessions WHERE user_id = ${id}`;
  await audit(user.id, "staff.update", "users", id, { role, status });
  return back("/admin/users", "saved=1");
}
