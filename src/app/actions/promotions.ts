"use server";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { audit } from "@/lib/audit";
import { assignPromotion, cancelEntitlement, createPromotion, duplicatePromotion, errText, promotionAction, updatePromotion } from "@/lib/promotions";

const S = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const back = (path: string, kind: "saved" | "error", msg: string) => redirect(`${path}${path.includes("?") ? "&" : "?"}${kind === "saved" ? "saved=1&note=" : "error="}${encodeURIComponent(msg)}`);
const ms = (v: string) => (v ? Date.parse(v + ":00Z") : null);

/** Turns the form into the API body. Money values are typed in major units (dollars) and sent in minor units. */
function body(fd: FormData, partial = false) {
  const type = S(fd, "type");
  const b: Record<string, unknown> = { name: S(fd, "name"), description: S(fd, "description"), maxRedemptions: S(fd, "maxRedemptions") || null, endAt: ms(S(fd, "endAt")) };
  if (partial) return b;
  b.type = type;
  if (type === "percentage") b.percent = Number(S(fd, "value"));
  else { b.value = Math.round(Number(S(fd, "value")) * 100); b.currency = S(fd, "currency").toUpperCase(); }
  b.durationHours = Math.round(Number(S(fd, "durationValue")) * Number(S(fd, "durationUnit") || 1));
  b.trigger = S(fd, "trigger"); b.eligibility = S(fd, "eligibility"); b.segment = S(fd, "segment") || null;
  b.startAt = ms(S(fd, "startAt"));
  b.countries = S(fd, "countries") ? S(fd, "countries").split(/[\s,;]+/).filter(Boolean) : null;
  b.products = fd.getAll("product").map(String).map((pid) => {
    const plans = fd.getAll("plan").map(String).filter((p) => p.startsWith(pid + "|")).map((p) => p.slice(pid.length + 1));
    return { productId: pid, planIds: plans.length ? plans : null };
  });
  return b;
}

export async function createPromotionAction(fd: FormData) {
  const u = await requireStaff("promotions");
  const r = await createPromotion(body(fd));
  if (!r.ok) back("/admin/promotions/new", "error", errText(r.error));
  else {
    await audit(u.id, "promotion.create", "promotion", r.data.id, { name: S(fd, "name") });
    if (S(fd, "intent") === "activate") { const a = await promotionAction(r.data.id, "activate"); if (!a.ok) back(`/admin/promotions/${r.data.id}`, "error", errText(a.error)); }
    back(`/admin/promotions/${r.data.id}`, "saved", S(fd, "intent") === "activate" ? "Promotion created and activated." : "Draft saved.");
  }
}

export async function updatePromotionAction(fd: FormData) {
  const u = await requireStaff("promotions");
  const id = S(fd, "id");
  const r = await updatePromotion(id, body(fd, S(fd, "partial") === "1"));
  await audit(u.id, "promotion.update", "promotion", id);
  back(`/admin/promotions/${id}`, r.ok ? "saved" : "error", r.ok ? "Saved. Offers already given to customers are unchanged." : errText(r.error));
}

export async function promotionStatusAction(fd: FormData) {
  const u = await requireStaff("promotions");
  const id = S(fd, "id"), action = S(fd, "action"), to = S(fd, "to") || `/admin/promotions/${id}`;
  if (action === "duplicate") {
    const d = await duplicatePromotion(id);
    await audit(u.id, "promotion.duplicate", "promotion", id);
    return back(d.ok ? `/admin/promotions/${d.data.id}` : to, d.ok ? "saved" : "error", d.ok ? "Duplicated as a new draft." : errText(d.error));
  }
  const r = await promotionAction(id, action);
  await audit(u.id, "promotion." + action, "promotion", id);
  back(to, r.ok ? "saved" : "error", r.ok ? `Promotion ${action} done.` : errText(r.error));
}

export async function assignPromotionAction(fd: FormData) {
  const u = await requireStaff("promotions");
  const id = S(fd, "id");
  const r = await assignPromotion(id, S(fd, "email").toLowerCase(), S(fd, "productId") || undefined);
  await audit(u.id, "promotion.assign", "promotion", id, { email: S(fd, "email") });
  back(`/admin/promotions/${id}`, r.ok ? "saved" : "error", r.ok ? (r.data.created ? "Offer assigned to the customer." : "That customer already has this offer.") : errText(r.error));
}

export async function cancelEntitlementAction(fd: FormData) {
  const u = await requireStaff("promotions");
  const id = S(fd, "id"), promo = S(fd, "promotionId");
  const r = await cancelEntitlement(id, S(fd, "note") || "cancelled from the admin");
  await audit(u.id, "promotion.entitlement.cancel", "promotion", promo, { entitlement: id });
  back(`/admin/promotions/${promo}`, r.ok ? "saved" : "error", r.ok ? "That customer's offer was cancelled." : errText(r.error));
}
