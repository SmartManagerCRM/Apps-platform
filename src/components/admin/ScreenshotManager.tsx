"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Item = { id: string; url: string };
const MAX = 5 * 1024 * 1024;

export function ScreenshotManager({ productId, items }: { productId: string | null; items: Item[] }) {
  const router = useRouter(); const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const reason: Record<string, string> = { too_large: "is larger than 5 MB", unsupported_image: "is not a PNG, JPEG, WebP or GIF image", empty: "is empty" };

  async function upload(files: FileList | null) {
    if (!files?.length || !productId) return;
    setBusy(true); setMsg(null); let done = 0; const errors: string[] = [];
    for (const f of Array.from(files)) {
      if (f.size > MAX) { errors.push(`${f.name} ${reason.too_large}`); continue; }
      try {
        const r = await fetch(`/api/admin/media?product=${productId}`, { method: "PUT", body: f });
        if (r.ok) done++; else errors.push(`${f.name} ${reason[(await r.json().catch(() => ({}))).error] ?? "could not be uploaded"}`);
      } catch { errors.push(`${f.name} could not be uploaded`); }
    }
    if (input.current) input.current.value = "";
    setBusy(false);
    setMsg({ ok: !errors.length, text: [done ? `${done} screenshot${done > 1 ? "s" : ""} uploaded.` : "", ...errors].filter(Boolean).join(" ") });
    router.refresh();
  }
  async function remove(id: string) {
    if (!confirm("Remove this screenshot from the website?")) return;
    setBusy(true);
    const r = await fetch(`/api/admin/media?id=${id}`, { method: "DELETE" });
    setBusy(false); setMsg({ ok: r.ok, text: r.ok ? "Screenshot removed." : "Could not remove the screenshot." }); router.refresh();
  }

  return (
    <section id="screenshots-admin" className="card mt-6 p-5">
      <h2 className="text-lg font-bold">Screenshots</h2>
      <p className="mt-1 text-sm text-ink-muted">They appear on the product page (and the first one in the page header). PNG, JPEG, WebP or GIF, up to 5 MB each. Shown in the order uploaded.</p>
      {!productId ? <p className="mt-4 rounded-xl bg-surface p-4 text-sm text-ink-muted">Save the product first, then upload its screenshots here.</p> : (
        <>
          {items.length > 0 && (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{items.map((s) => (
              <li key={s.id} className="relative overflow-hidden rounded-xl border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.url} alt="" className="aspect-video w-full object-cover" loading="lazy" />
                <button type="button" disabled={busy} onClick={() => remove(s.id)} className="absolute end-2 top-2 rounded-lg bg-white/95 px-2 py-1 text-xs font-semibold text-red-700 shadow hover:bg-red-50 disabled:opacity-50">Remove</button>
              </li>))}
            </ul>)}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input ref={input} id="shot-files" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple disabled={busy} onChange={(e) => upload(e.target.files)} className="block text-sm file:me-3 file:rounded-lg file:border-0 file:bg-brand-100 file:px-3 file:py-2 file:font-semibold file:text-brand" aria-label="Upload screenshots" />
            {busy && <span className="text-sm text-ink-muted" role="status">Working…</span>}
          </div>
          {msg && <p role="status" className={`mt-3 text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</p>}
        </>
      )}
    </section>
  );
}
