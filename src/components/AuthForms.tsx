"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { forgotAction, loginAction, registerAction, resetAction, type AuthState } from "@/app/actions/auth";
import { locales, localeNames } from "@/lib/i18n/config";
import Turnstile from "./Turnstile";

type T = Record<string, any>;
const init: AuthState = {};

function Msg({ state, t }: { state: AuthState; t: T }) {
  if (state.error) return <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{t.errors[state.error] ?? t[state.error] ?? t.errors.server}</p>;
  if (state.ok) return <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{t[state.ok]}</p>;
  return null;
}
const Field = ({ id, label, type = "text", auto, hint, ltr = false, dv }: { id: string; label: string; type?: string; auto?: string; hint?: string; ltr?: boolean; dv?: string }) => (
  <div><label className="label" htmlFor={id}>{label}</label><input key={dv ?? ""} defaultValue={dv} id={id} name={id} type={type} autoComplete={auto} required dir={ltr ? "ltr" : undefined} className={`input ${ltr ? "text-start" : ""}`} />{hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}</div>
);
const Honey = () => <div className="absolute -start-[9999px]" aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off" /></div>;

export function LoginForm({ t, locale, next, google, admin = false, turnstileKey = "" }: { t: T; locale: string; next?: string; google: boolean; admin?: boolean; turnstileKey?: string }) {
  const [s, a, pending] = useActionState(loginAction, init);
  const [keep, setKeep] = useState("");
  const [verified, setVerified] = useState(!turnstileKey); // sign-in stays disabled until Turnstile passes (when configured)
  const [round, setRound] = useState(0);
  return (
    <form action={(fd) => { setKeep(String(fd.get("email") ?? "")); a(fd); setRound((n) => n + 1); }} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />{next && <input type="hidden" name="next" value={next} />}{admin && <input type="hidden" name="admin" value="1" />}
      <Msg state={s} t={t} />
      <Field id="email" label={t.email} type="email" auto="email" ltr dv={keep} />
      <Field id="password" label={t.password} type="password" auto="current-password" />
      {turnstileKey && <Turnstile siteKey={turnstileKey} resetKey={round} onReady={setVerified} lang={locale} />}
      <button className="btn-primary w-full" disabled={pending || !verified}>{t.signIn}</button>
      {!admin && <div className="flex items-center justify-between text-sm"><Link href={`/${locale}/forgot-password`} className="text-brand hover:underline">{t.forgot}</Link><Link href={`/${locale}/register`} className="text-brand hover:underline">{t.register}</Link></div>}
      {google && !admin && <a href={`/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn w-full border border-slate-300 bg-white text-navy hover:bg-surface">{t.google}</a>}
    </form>
  );
}

export function RegisterForm({ t, locale, google }: { t: T; locale: string; google: boolean }) {
  const [s, a, pending] = useActionState(registerAction, init);
  const [keep, setKeep] = useState({ name: "", email: "" });
  return (
    <form action={(fd) => { setKeep({ name: String(fd.get("name") ?? ""), email: String(fd.get("email") ?? "") }); a(fd); }} className="space-y-4">
      <input type="hidden" name="locale" value={locale} /><Honey />
      <Msg state={s} t={t} />
      <Field id="name" label={t.name} auto="name" dv={keep.name} />
      <Field id="email" label={t.email} type="email" auto="email" ltr dv={keep.email} />
      <Field id="password" label={t.password} type="password" auto="new-password" hint={t.passwordHint} />
      <div><label className="label" htmlFor="language">{t.language}</label>
        <select id="language" name="language" defaultValue={locale} className="input">{locales.map((l) => <option key={l} value={l}>{localeNames[l]}</option>)}</select></div>
      <button className="btn-primary w-full" disabled={pending}>{t.register}</button>
      <p className="text-center text-sm text-ink-muted">{t.haveAccount} <Link href={`/${locale}/login`} className="font-semibold text-brand">{t.signIn}</Link></p>
      {google && <a href="/api/auth/google" className="btn w-full border border-slate-300 bg-white text-navy hover:bg-surface">{t.google}</a>}
    </form>
  );
}

export function ForgotForm({ t, locale }: { t: T; locale: string }) {
  const [s, a, pending] = useActionState(forgotAction, init);
  return (
    <form action={a} className="space-y-4"><input type="hidden" name="locale" value={locale} />
      <Msg state={s} t={t} /><Field id="email" label={t.email} type="email" auto="email" ltr />
      <button className="btn-primary w-full" disabled={pending}>{t.sendLink}</button></form>
  );
}

export function ResetForm({ t, locale, token }: { t: T; locale: string; token: string }) {
  const [s, a, pending] = useActionState(resetAction, init);
  return (
    <form action={a} className="space-y-4"><input type="hidden" name="locale" value={locale} /><input type="hidden" name="token" value={token} />
      <Msg state={s} t={t} /><Field id="password" label={t.newPassword} type="password" auto="new-password" hint={t.passwordHint} />
      <button className="btn-primary w-full" disabled={pending}>{t.reset}</button></form>
  );
}
