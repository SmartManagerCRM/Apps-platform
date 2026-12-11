"use client";
import { useActionState } from "react";
import { changePasswordAction, requestDeletionAction, updateProfileAction, type AuthState } from "@/app/actions/auth";
import { locales, localeNames } from "@/lib/i18n/config";

const init: AuthState = {};
function Msg({ s, t }: { s: AuthState; t: any }) {
  if (s.error) return <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{t.settings[s.error] ?? t.errors?.[s.error] ?? t.errors.server}</p>;
  if (s.ok) return <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{t.settings[s.ok] ?? t.settings.saved}</p>;
  return null;
}
export default function SettingsForms({ save, t, auth, user, locale, hasPassword }: { save: string; t: any; auth: any; user: { name: string; email: string; language: string }; locale: string; hasPassword: boolean }) {
  const [p, pa, pp] = useActionState(updateProfileAction, init);
  const [w, wa, wp] = useActionState(changePasswordAction, init);
  const [d, da, dp] = useActionState(requestDeletionAction, init);
  const tt = { ...t, errors: auth.errors };
  return (
    <div className="space-y-6">
      <form action={pa} className="card space-y-4 p-6"><h2 className="text-lg font-bold">{t.settings.profile}</h2><Msg s={p} t={tt} />
        <div><label className="label" htmlFor="s-name">{auth.name}</label><input id="s-name" name="name" defaultValue={user.name} required className="input" /></div>
        <div><label className="label" htmlFor="s-email">{auth.email}</label><input id="s-email" value={user.email} readOnly dir="ltr" className="input bg-surface text-start" /></div>
        <div><label className="label" htmlFor="s-lang">{auth.language}</label><select id="s-lang" name="language" defaultValue={user.language} className="input">{locales.map((l) => <option key={l} value={l}>{localeNames[l]}</option>)}</select></div>
        <button className="btn-primary" disabled={pp}>{save}</button></form>
      <form action={wa} className="card space-y-4 p-6"><h2 className="text-lg font-bold">{t.settings.changePassword}</h2><Msg s={w} t={tt} />
        {hasPassword && <div><label className="label" htmlFor="s-cur">{t.settings.currentPassword}</label><input id="s-cur" name="current" type="password" autoComplete="current-password" required className="input" /></div>}
        <div><label className="label" htmlFor="s-new">{auth.newPassword}</label><input id="s-new" name="password" type="password" autoComplete="new-password" required className="input" /><p className="mt-1 text-xs text-ink-muted">{auth.passwordHint}</p></div>
        <button className="btn-primary" disabled={wp}>{t.settings.changePassword}</button></form>
      <form action={da} className="card space-y-3 border-rose-200 p-6"><input type="hidden" name="locale" value={locale} /><h2 className="text-lg font-bold text-rose-700">{t.settings.deleteTitle}</h2><p className="text-sm text-ink-muted">{t.settings.deleteText}</p><Msg s={d} t={tt} />
        <button className="btn border border-rose-300 text-rose-700 hover:bg-rose-50" disabled={dp}>{t.settings.deleteBtn}</button></form>
    </div>
  );
}
