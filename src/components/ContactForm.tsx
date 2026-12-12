"use client";
import { useActionState, useEffect, useState } from "react";
import { submitContact, type ContactState } from "@/app/actions/contact";
import Turnstile from "./Turnstile";

type T = { name: string; email: string; subject: string; message: string; send: string; success: string; errors: Record<string, string> };

export default function ContactForm({ t, locale, turnstileKey = "" }: { t: T; locale: string; turnstileKey?: string }) {
  const [state, action, pending] = useActionState<ContactState, FormData>(submitContact, {});
  const [ts, setTs] = useState("0");
  const [verified, setVerified] = useState(!turnstileKey);
  const [round, setRound] = useState(0);
  const [v, setV] = useState({ name: "", email: "", subject: "", message: "" });
  const submit = (fd: FormData) => {
    setV({ name: String(fd.get("name") ?? ""), email: String(fd.get("email") ?? ""), subject: String(fd.get("subject") ?? ""), message: String(fd.get("message") ?? "") });
    action(fd); setRound((n) => n + 1);
  };
  useEffect(() => {
    setTs(String(Date.now()));
    // Prefill the subject from ?subject= (used by the "Notify me" buttons on coming-soon products).
    const pre = new URLSearchParams(window.location.search).get("subject")?.slice(0, 200);
    if (pre) setV((x) => (x.subject ? x : { ...x, subject: pre }));
  }, []);

  if (state.ok) return <div role="status" className="card border-emerald-200 bg-emerald-50 p-6 text-emerald-800">{t.success}</div>;
  const err = (k: "name" | "email" | "subject" | "message") => state.fields?.[k] && <p id={`${k}-err`} className="mt-1 text-xs text-rose-600">{t.errors[k]}</p>;
  const a = (k: "name" | "email" | "subject" | "message") => ({ "aria-invalid": !!state.fields?.[k], "aria-describedby": state.fields?.[k] ? `${k}-err` : undefined });

  return (
    <form action={submit} className="card space-y-4 p-6" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="ts" value={ts} />
      <div className="absolute -start-[9999px]" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state.error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{t.errors[state.error]}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="c-name">{t.name}</label><input key={v.name} defaultValue={v.name} id="c-name" name="name" required autoComplete="name" className="input" {...a("name")} />{err("name")}</div>
        <div><label className="label" htmlFor="c-email">{t.email}</label><input key={v.email} defaultValue={v.email} id="c-email" name="email" type="email" required autoComplete="email" dir="ltr" className="input text-start" {...a("email")} />{err("email")}</div>
      </div>
      <div><label className="label" htmlFor="c-subject">{t.subject}</label><input key={v.subject} defaultValue={v.subject} id="c-subject" name="subject" required className="input" {...a("subject")} />{err("subject")}</div>
      <div><label className="label" htmlFor="c-message">{t.message}</label><textarea key={v.message} defaultValue={v.message} id="c-message" name="message" required rows={6} className="input" {...a("message")} />{err("message")}</div>
      {turnstileKey && <Turnstile siteKey={turnstileKey} resetKey={round} onReady={setVerified} lang={locale} />}
      <button type="submit" className="btn-primary" disabled={pending || !verified}>{t.send}</button>
    </form>
  );
}
