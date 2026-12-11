import { sql, Row } from "./db";
import { pick, type Locale } from "./i18n/config";

export type DownloadView = {
  id: string; slug: string; access: "public" | "purchase" | "license"; title: string; description: string;
  versions: { id: string; version: string; os: string; minOs: string | null; size: number | null; sha256: string | null; releaseDate: string; notes: string; external: boolean }[];
};

export async function listProductDownloads(productId: string, locale: Locale): Promise<DownloadView[]> {
  const ds = await sql<Row[]>`SELECT * FROM downloads WHERE product_id = ${productId} AND published ORDER BY slug`;
  if (!ds.length) return [];
  const vs = await sql<Row[]>`SELECT * FROM download_versions WHERE published AND download_id IN ${sql(ds.map((d) => d.id))}
    ORDER BY release_date DESC, version DESC`;
  return ds.map((d) => {
    const t = pick<any>(d.translations, locale);
    return {
      id: d.id, slug: d.slug, access: d.access, title: t.title ?? d.slug, description: t.description ?? "",
      versions: vs.filter((v) => v.download_id === d.id).map((v) => ({
        id: v.id, version: v.version, os: v.os, minOs: v.min_os_version, size: v.file_size == null ? null : Number(v.file_size), sha256: v.sha256,
        releaseDate: new Date(v.release_date).toISOString().slice(0, 10), notes: (pick<any>(v.release_notes, locale)?.text ?? "") as string, external: !v.file_key && !!v.external_url,
      })),
    };
  });
}

export const formatBytes = (n: number | null) => {
  if (n == null) return "";
  const u = ["B", "KB", "MB", "GB"]; let i = 0, v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i ? 1 : 0)} ${u[i]}`;
};
