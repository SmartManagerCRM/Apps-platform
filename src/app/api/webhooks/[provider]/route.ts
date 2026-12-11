import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getAdapter } from "@/lib/payments/registry";
import { processEvent } from "@/lib/payments/process";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const [row] = await sql`SELECT * FROM payment_providers WHERE key = ${provider}`;
  const adapter = getAdapter(provider);
  // Unknown, disabled or unconfigured providers never process anything.
  if (!row || !adapter || !row.enabled) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const secret = row.secret_env_name ? process.env[row.secret_env_name] : undefined;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const raw = await req.text();
  if (raw.length > 512_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  if (!adapter.verifyWebhook(raw, req.headers, secret)) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });

  const ev = adapter.parseEvent(raw);
  if (!ev) return NextResponse.json({ ok: true, result: "ignored" });
  try {
    const result = await processEvent(row.id, ev);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error("[webhook] processing failed", provider, ev.eventId, e);
    return NextResponse.json({ error: "processing_failed" }, { status: 500 }); // provider will retry
  }
}
