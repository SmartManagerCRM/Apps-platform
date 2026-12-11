import { NextRequest, NextResponse } from "next/server";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createWriteStream, openSync, readSync, closeSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { can, getUser } from "@/lib/session";
import { ALLOWED_EXT, extOf, magicOk, pathForKey, removeFile, safeFileName } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Streaming upload: PUT /api/admin/upload?version=<uuid>&name=<file name>. Body = raw file bytes (never buffered in memory). */
export async function PUT(req: NextRequest) {
  const user = await getUser();
  if (!user || !can(user.role, "downloads")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const origin = req.headers.get("origin");
  if (origin && origin !== env.siteUrl && origin !== req.nextUrl.origin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const versionId = req.nextUrl.searchParams.get("version") ?? "";
  const name = safeFileName(req.nextUrl.searchParams.get("name") ?? "");
  const ext = extOf(name);
  if (!/^[0-9a-f-]{36}$/i.test(versionId) || !(ext in ALLOWED_EXT)) return NextResponse.json({ error: "unsupported_file_type", allowed: Object.keys(ALLOWED_EXT) }, { status: 400 });
  const max = env.maxUploadMb * 1024 * 1024;
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > max) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const [v] = await sql`SELECT id, file_key FROM download_versions WHERE id = ${versionId}`;
  if (!v || !req.body) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const key = randomUUID();
  const hash = createHash("sha256");
  let size = 0;
  const counter = new Transform({ transform(chunk, _e, cb) { size += chunk.length; if (size > max) return cb(new Error("too_large")); hash.update(chunk); cb(null, chunk); } });
  try {
    await pipeline(Readable.fromWeb(req.body as any), counter, createWriteStream(pathForKey(key), { mode: 0o640 }));
    const head = Buffer.alloc(8); const fd = openSync(pathForKey(key), "r"); readSync(fd, head, 0, 8, 0); closeSync(fd);
    if (size === 0 || !magicOk(ext, head)) { removeFile(key); return NextResponse.json({ error: "file_content_mismatch" }, { status: 400 }); }
  } catch (e: any) {
    removeFile(key);
    return NextResponse.json({ error: e?.message === "too_large" ? "too_large" : "upload_failed" }, { status: e?.message === "too_large" ? 413 : 500 });
  }
  const sha = hash.digest("hex");
  await sql`UPDATE download_versions SET file_key = ${key}, file_name = ${name}, file_size = ${size}, sha256 = ${sha} WHERE id = ${versionId}`;
  if (v.file_key) removeFile(v.file_key);
  await audit(user.id, "download.upload", "download_version", versionId, { name, size, sha256: sha });
  return NextResponse.json({ ok: true, size, sha256: sha });
}
