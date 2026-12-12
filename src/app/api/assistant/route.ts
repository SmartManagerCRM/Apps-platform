import { NextRequest, NextResponse } from "next/server";
import { answer, type Intent, type Knowledge } from "@/lib/assistant";
import { listProducts, listFaqs, getContact } from "@/lib/content";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { env } from "@/lib/env";
import { hashIp } from "@/lib/crypto";

export const dynamic = "force-dynamic";

// ── Knowledge cache: replies never wait on the database after the first load (5 min TTL, stale copy kept on DB errors)
const cache = new Map<Locale, { at: number; data: Knowledge }>();
const EMPTY = { supportEmail: "support@smartmanager.me", businessEmail: "contact@millenniumtco.com", phone: "+216 27 67 97 97", location: "Tunisia" };
async function knowledge(locale: Locale): Promise<Knowledge> {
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

// ── Per-IP rate limit in memory (30 messages / minute): no database round trip for a chat reply.
const hits = new Map<string, { n: number; reset: number }>();
function limited(key: string) {
  const now = Date.now(); const h = hits.get(key);
  if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + 60_000 }); if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k); return false; }
  return ++h.n > 30;
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== env.siteUrl && origin !== req.nextUrl.origin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "0.0.0.0";
  if (limited(hashIp(ip))) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const body = await req.json().catch(() => null) as { q?: unknown; locale?: unknown; intent?: unknown } | null;
  const q = typeof body?.q === "string" ? body.q.trim().slice(0, 300) : "";
  const locale = typeof body?.locale === "string" && isLocale(body.locale) ? body.locale : "en";
  const intent = body?.intent === "order" || body?.intent === "book" || body?.intent === "info" ? (body.intent as Intent) : undefined;
  if (!q && !intent) return NextResponse.json({ error: "empty" }, { status: 400 });

  const reply = answer(q, locale, await knowledge(locale), intent);
  return NextResponse.json(reply, { headers: { "Cache-Control": "no-store" } });
}
