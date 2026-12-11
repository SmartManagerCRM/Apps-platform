import { ConfirmButton } from "@/components/admin/Bits";
import { Flash, PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { deleteMessage, setMessageStatus } from "@/app/actions/admin";

export default async function Messages({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("messages");
  const sp = await searchParams;
  const rows = await sql`SELECT * FROM contact_messages ${sp.status ? sql`WHERE status = ${sp.status}` : sql``} ORDER BY created_at DESC LIMIT 200`;
  return (
    <>
      <PageTitle title="Contact messages" />
      <Flash sp={sp} />
      <p className="mb-4 flex flex-wrap gap-2 text-sm">{["", "new", "read", "resolved", "spam"].map((s) => <a key={s} href={s ? `?status=${s}` : "?"} className={`chip ${sp.status === s || (!sp.status && !s) ? "bg-brand text-white" : "bg-white text-navy ring-1 ring-slate-200"}`}>{s || "all"}</a>)}</p>
      <div className="space-y-3">
        {rows.map((m) => (
          <article key={m.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">{m.subject}</h2><p className="text-xs text-ink-muted" dir="ltr">{m.name} &lt;{m.email}&gt; · {m.locale} · {new Date(m.created_at).toISOString().slice(0, 16).replace("T", " ")}</p></div><span className="chip bg-slate-100">{m.status}</span></div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm" dir="auto">{m.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {["read", "resolved", "spam"].filter((s) => s !== m.status).map((s) => <form key={s} action={setMessageStatus.bind(null, m.id, s)}><button className="btn-outline btn-sm">Mark {s}</button></form>)}
              <a className="btn-outline btn-sm" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: " + m.subject)}`}>Reply</a>
              <form action={deleteMessage.bind(null, m.id)}><ConfirmButton message="Delete this message?">Delete</ConfirmButton></form>
            </div>
          </article>
        ))}
        {!rows.length && <p className="card p-10 text-center text-ink-muted">No messages.</p>}
      </div>
    </>
  );
}
