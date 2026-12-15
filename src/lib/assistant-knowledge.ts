import type { Knowledge } from "./assistant";
import { listProducts, listFaqs, getContact } from "./content";
import type { Locale } from "./i18n/config";

// ── Knowledge cache: replies never wait on the database after the first load (5 min TTL, stale copy kept on DB errors)
const cache = new Map<Locale, { at: number; data: Knowledge }>();
const EMPTY = { supportEmail: "support@smartmanager.me", businessEmail: "contact@millenniumtco.com", phone: "+216 27 67 97 97", location: "Tunisia" };
export async function knowledge(locale: Locale): Promise<Knowledge> {
  const hit = cache.get(locale);
  if (hit && Date.now() - hit.at < 300_000) return hit.data;
  try {
    const [products, faqs, contact] = await Promise.all([listProducts(locale), listFaqs(locale), getContact()]);
    const data = { products, faqs, contact };
    cache.set(locale, { at: Date.now(), data });
    return data;
  } catch {
    return hit?.data ?? { products: [], faqs: [], contact: EMPTY };
  }
}


/** Called by the admin after content edits so the assistant never answers from stale data. */
export function clearKnowledgeCache() { cache.clear(); }
