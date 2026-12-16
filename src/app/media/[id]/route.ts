import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Public screenshots uploaded from the admin. IDs are random and never reused; a short cache keeps a removed screenshot from lingering in browsers and on the hosting edge. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [r] = await sql<{ data: Buffer; mime: string }[]>`SELECT data, mime FROM product_media WHERE id = ${id} AND data IS NOT NULL`;
  if (!r) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(r.data), { headers: { "Content-Type": r.mime, "Cache-Control": "public, max-age=300, s-maxage=60", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" } });
}
