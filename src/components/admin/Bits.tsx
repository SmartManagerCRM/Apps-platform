"use client";
import { useState } from "react";

export function ConfirmButton({ children, message, className = "btn btn-sm border border-rose-300 text-rose-700 hover:bg-rose-50" }: { children: React.ReactNode; message: string; className?: string }) {
  return <button className={className} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>{children}</button>;
}

export function UploadWidget({ versionId, hasFile, accept }: { versionId: string; hasFile: boolean; accept: string }) {
  const [state, setState] = useState<{ kind: "idle" | "up" | "ok" | "err"; text?: string; pct?: number }>({ kind: "idle" });
  const send = (file: File) => {
    setState({ kind: "up", pct: 0 });
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api/admin/upload?version=${versionId}&name=${encodeURIComponent(file.name)}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && setState({ kind: "up", pct: Math.round((e.loaded / e.total) * 100) });
    xhr.onload = () => {
      let j: any = {}; try { j = JSON.parse(xhr.responseText); } catch { /* */ }
      if (xhr.status === 200) { setState({ kind: "ok", text: `Uploaded. SHA-256 ${String(j.sha256).slice(0, 16)}…` }); setTimeout(() => location.reload(), 900); }
      else setState({ kind: "err", text: j.error ?? `Upload failed (${xhr.status})` });
    };
    xhr.onerror = () => setState({ kind: "err", text: "Network error" });
    xhr.send(file);
  };
  return (
    <div className="text-xs">
      <label className="btn btn-sm cursor-pointer border border-slate-300 hover:bg-surface">
        {hasFile ? "Replace file" : "Upload file"}
        <input type="file" accept={accept} className="sr-only" onChange={(e) => e.target.files?.[0] && send(e.target.files[0])} />
      </label>
      {state.kind === "up" && <span className="ms-2">Uploading… {state.pct}%</span>}
      {state.kind === "ok" && <span className="ms-2 text-emerald-700">{state.text}</span>}
      {state.kind === "err" && <span role="alert" className="ms-2 text-rose-700">{state.text}</span>}
    </div>
  );
}
