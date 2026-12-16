import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton, UploadWidget } from "@/components/admin/Bits";
import { Flash, PageTitle, ResourceForm } from "@/components/admin/AdminUI";
import { sql, Row } from "@/lib/db";
import { resources } from "@/lib/admin/resources";
import { requireStaff } from "@/lib/session";
import { deleteResource, deleteVersion, revokeLicense, saveResource, saveVersion } from "@/app/actions/admin";
import { ALLOWED_EXT } from "@/lib/storage";
import { formatBytes } from "@/lib/downloads";
import { locales } from "@/lib/i18n/config";
import { ScreenshotManager } from "@/components/admin/ScreenshotManager";
import { loadProductPrices } from "@/lib/admin/price-sync";

export default async function Edit({ params, searchParams }: { params: Promise<{ resource: string; id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { resource, id } = await params;
  const r = resources[resource];
  if (!r) notFound();
  await requireStaff(r.module);
  const sp = await searchParams;
  const isNew = id === "new";
  let row: Row | null = null;
  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    [row] = await sql<Row[]>`SELECT * FROM ${sql(r.table)} WHERE id = ${id}`;
    if (!row) notFound();
    if (r.pricing) row = { ...row, ...(await loadProductPrices(id)) };
  }
  const versions = r.extra === "downloadVersions" && row ? await sql<Row[]>`SELECT * FROM download_versions WHERE download_id = ${id} ORDER BY release_date DESC, version DESC` : [];
  const shots = r.pricing ? (isNew ? [] : await sql<Row[]>`SELECT id, url FROM product_media WHERE product_id = ${id} AND kind = 'screenshot' ORDER BY sort, id`) : null;
  const accept = Object.keys(ALLOWED_EXT).join(",");

  return (
    <>
      <PageTitle title={isNew ? `New ${r.singular}` : `Edit ${r.singular}`} sub={r.description} action={
        <div className="flex gap-2">
          {resource === "licenses" && row && row.status === "active" && <form action={revokeLicense.bind(null, id)}><ConfirmButton message="Revoke this license?">Revoke</ConfirmButton></form>}
          {!isNew && r.canDelete && <form action={deleteResource.bind(null, r.key, id)}><ConfirmButton message={`Delete this ${r.singular}? This cannot be undone.`}>Delete</ConfirmButton></form>}
        </div>} />
      <Flash sp={sp} />
      <ResourceForm r={r} row={row} action={saveResource.bind(null, r.key, id)} />
      {shots && <ScreenshotManager productId={isNew ? null : id} items={shots.map((s) => ({ id: s.id as string, url: s.url as string }))} />}

      {r.extra === "downloadVersions" && row && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-bold">Versions</h2>
          <p className="mb-4 max-w-3xl text-sm text-ink-muted">Create a version, upload its package ({accept.replace(/\./g, "")}), then tick “Published”. Android and iOS apps are linked to their official store page through the external URL instead of a file.</p>
          <div className="space-y-4">
            {versions.map((v) => (
              <div key={v.id} className="card p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold" dir="ltr">v{v.version} · {v.os}</span>
                  <span className="text-xs text-ink-muted" dir="ltr">{v.file_name ? `${v.file_name} · ${formatBytes(Number(v.file_size))} · sha256 ${String(v.sha256).slice(0, 12)}…` : v.external_url ? "store link" : "no file yet"}</span>
                </div>
                <VersionForm id={v.id} downloadId={id} v={v} />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  {v.os !== "android" && v.os !== "ios" && <UploadWidget versionId={v.id} hasFile={!!v.file_key} accept={accept} />}
                  <form action={deleteVersion.bind(null, id, v.id)}><ConfirmButton message="Delete this version and its file?">Delete version</ConfirmButton></form>
                </div>
              </div>
            ))}
            <div className="card border-dashed p-5"><h3 className="mb-3 font-semibold">Add version</h3><VersionForm id="new" downloadId={id} v={null} /></div>
          </div>
        </section>
      )}
      <p className="mt-8"><Link href={`/admin/r/${r.key}`} className="text-sm text-brand">← Back to list</Link></p>
    </>
  );
}

function VersionForm({ id, downloadId, v }: { id: string; downloadId: string; v: Row | null }) {
  return (
    <form action={saveVersion.bind(null, downloadId, id)} className="grid gap-3 sm:grid-cols-4">
      <div><label className="label">Version</label><input name="version" defaultValue={v?.version} required className="input" dir="ltr" placeholder="1.0.0" /></div>
      <div><label className="label">Operating system</label><select name="os" defaultValue={v?.os ?? "windows"} className="input">{["windows", "macos", "linux", "android", "ios", "web"].map((o) => <option key={o}>{o}</option>)}</select></div>
      <div><label className="label">Minimum supported version</label><input name="min_os_version" defaultValue={v?.min_os_version ?? ""} className="input" placeholder="Windows 10" /></div>
      <div><label className="label">Release date</label><input type="date" name="release_date" defaultValue={v ? new Date(v.release_date).toISOString().slice(0, 10) : ""} className="input" /></div>
      <div className="sm:col-span-4"><label className="label">Official store / external URL (optional, https)</label><input name="external_url" defaultValue={v?.external_url ?? ""} className="input" dir="ltr" placeholder="https://play.google.com/store/apps/details?id=…" /></div>
      {locales.map((l) => <div key={l} className="sm:col-span-4"><label className="label">Release notes ({l})</label><textarea name={`notes.${l}`} rows={2} defaultValue={v?.release_notes?.[l]?.text ?? ""} className="input" dir={l === "ar" ? "rtl" : "ltr"} /></div>)}
      <div className="flex items-center gap-4 sm:col-span-4">{v && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={v.published} className="h-4 w-4 accent-brand" />Published</label>}<button className="btn-primary btn-sm">{v ? "Save version" : "Create version"}</button></div>
    </form>
  );
}
