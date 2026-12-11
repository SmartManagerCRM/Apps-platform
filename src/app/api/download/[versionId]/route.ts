import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import { cookies } from "next/headers";
import { sql, Row } from "@/lib/db";
import { getUser } from "@/lib/session";
import { hasActiveLicense, hasProductEntitlement } from "@/lib/entitlements";
import { fileExists, openFile, safeFileName } from "@/lib/storage";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpHash, userAgent } from "@/lib/request";
import { isLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

async function log(versionId: string | null, userId: string | null, result: "granted" | "denied" | "not_found") {
  await sql`INSERT INTO download_logs (version_id, user_id, ip_hash, user_agent, result) VALUES (${versionId}, ${userId}, ${await clientIpHash()}, ${await userAgent()}, ${result})`.catch(() => {});
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(versionId)) return new NextResponse("Not found", { status: 404 });
  if (!(await rateLimit(`dl:${await clientIpHash()}`, 30, 600))) return new NextResponse("Too many requests", { status: 429 });

  const [v] = await sql<Row[]>`SELECT dv.*, d.access, d.product_id FROM download_versions dv JOIN downloads d ON d.id = dv.download_id
    JOIN products p ON p.id = d.product_id WHERE dv.id = ${versionId} AND dv.published AND d.published AND p.published`;
  const user = await getUser();
  if (!v) { await log(null, user?.id ?? null, "not_found"); return new NextResponse("Not found", { status: 404 }); }

  // ---- Entitlement check (server-side, on every request) ----
  let allowed = v.access === "public";
  if (!allowed && user) allowed = v.access === "purchase" ? await hasProductEntitlement(user, v.product_id) : await hasActiveLicense(user, v.product_id);
  if (!allowed) {
    await log(v.id, user?.id ?? null, "denied");
    if (!user) {
      const c = (await cookies()).get("sm_lang")?.value;
      const locale = isLocale(c) ? c : "en";
      return NextResponse.redirect(new URL(`/${locale}/login?next=/${locale}/account/downloads`, req.nextUrl.origin), 303);
    }
    return new NextResponse("Forbidden", { status: 403 });
  }

  await log(v.id, user?.id ?? null, "granted");
  if (!v.file_key && v.external_url && /^https:\/\//.test(v.external_url)) return NextResponse.redirect(v.external_url, 302);
  if (!v.file_key || !fileExists(v.file_key)) return new NextResponse("File unavailable", { status: 404 });

  const { stream, size } = openFile(v.file_key);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": "application/octet-stream", "Content-Length": String(size),
      "Content-Disposition": `attachment; filename="${safeFileName(v.file_name ?? `download-${v.version}`)}"`,
      "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store", ...(v.sha256 ? { "X-Checksum-Sha256": v.sha256 } : {}),
    },
  });
}
