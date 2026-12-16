import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { can, getUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { env } from "@/lib/env";
import { MAX_IMAGE_BYTES, sniffImage } from "@/lib/media";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;

async function guard(req: NextRequest) {
  const user = await getUser();
  if (!user || !(can(user.role, "media") || can(user.role, "products"))) return { err: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  const origin = req.headers.get("origin");
  let sameHost = false; try { sameHost = !!origin && new URL(origin).host === req.headers.get("host"); } catch { /* bad origin */ }
  if (origin && origin !== env.siteUrl && !sameHost) return { err: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  return { user };
}
const purge = () => { try { revalidatePath("/", "layout"); } catch { /* best effort */ } };

/** PUT /api/admin/media?product=<uuid> — body = raw image bytes (png, jpeg, webp, gif; max 5 MB). */
export async function PUT(req: NextRequest) {
  const g = await guard(req); if (g.err) return g.err;
  const productId = req.nextUrl.searchParams.get("product") ?? "";
  if (!UUID.test(productId)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_IMAGE_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) return NextResponse.json({ error: buf.length ? "too_large" : "empty" }, { status: buf.length ? 413 : 400 });
  const mime = sniffImage(buf);
  if (!mime) return NextResponse.json({ error: "unsupported_image" }, { status: 400 });
  const [p] = await sql`SELECT id FROM products WHERE id = ${productId}`;
  if (!p) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const [row] = await sql<{ id: string }[]>`
    INSERT INTO product_media (product_id, kind, url, data, mime, sort)
    SELECT ${productId}, 'screenshot', '/media/pending', ${buf}, ${mime}, COALESCE(MAX(sort), 0) + 10 FROM product_media WHERE product_id = ${productId}
    RETURNING id`;
  await sql`UPDATE product_media SET url = ${"/media/" + row.id} WHERE id = ${row.id}`;
  await audit(g.user!.id, "media.upload", "product_media", row.id, { product: productId, size: buf.length, mime });
  purge();
  return NextResponse.json({ ok: true, id: row.id, url: `/media/${row.id}` });
}

/** DELETE /api/admin/media?id=<uuid> */
export async function DELETE(req: NextRequest) {
  const g = await guard(req); if (g.err) return g.err;
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  await sql`DELETE FROM product_media WHERE id = ${id}`;
  await audit(g.user!.id, "media.delete", "product_media", id, {});
  purge();
  return NextResponse.json({ ok: true });
}
