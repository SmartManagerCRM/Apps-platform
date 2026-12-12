"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql, Row } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { createSession, destroyAllSessions, destroySession, getUser } from "@/lib/session";
import { checkEmailToken, safeNext, sendReset, sendVerification } from "@/lib/auth";
import { sendTemplate } from "@/lib/emails";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, clientIpHash } from "@/lib/request";
import { verifyTurnstile } from "@/lib/turnstile";
import { audit } from "@/lib/audit";
import { isLocale, defaultLocale, type Locale } from "@/lib/i18n/config";

export type AuthState = { error?: string; ok?: string; fields?: string[] };
const loc = (fd: FormData): Locale => { const l = String(fd.get("locale")); return isLocale(l) ? l : defaultLocale; };
const email = z.string().trim().toLowerCase().email().max(200);
const password = z.string().min(10).max(200);

export async function registerAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const locale = loc(fd);
  if (fd.get("website")) return { ok: "registered" }; // honeypot: pretend success
  if (!(await rateLimit(`register:${await clientIpHash()}`, 5, 3600))) return { error: "rate" };
  const p = z.object({ name: z.string().trim().min(2).max(120), email, password }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].path[0] as string };
  const { name, email: em, password: pw } = p.data;
  const pref = isLocale(String(fd.get("language"))) ? String(fd.get("language")) : locale;
  const [existing] = await sql<Row[]>`SELECT id FROM users WHERE lower(email) = ${em}`;
  if (existing) {
    // Do not reveal that the account exists.
    await sendTemplate("exists", em, locale, { path: `/${locale}/login` });
    return { ok: "registered" };
  }
  const [u] = await sql<Row[]>`INSERT INTO users (email, password_hash, name, preferred_language) VALUES (${em}, ${await hashPassword(pw)}, ${name}, ${pref}) RETURNING id, email, name`;
  await sendVerification({ id: u.id, email: u.email, name: u.name }, locale);
  await createSession(u.id);
  await audit(u.id, "user.register", "user", u.id);
  redirect(`/${locale}/account?welcome=1`);
}

export async function loginAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const locale = loc(fd);
  const ipHash = await clientIpHash();
  const p = z.object({ email, password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "invalid" };
  // Cloudflare Turnstile (when configured): checked before any account lookup, for customer AND admin sign-in.
  if (!(await verifyTurnstile(String(fd.get("cf-turnstile-response") ?? "") || null, await clientIp()))) return { error: "captcha" };
  if (!(await rateLimit(`login-ip:${ipHash}`, 20, 900)) || !(await rateLimit(`login-acct:${p.data.email}`, 10, 900))) return { error: "rate" };
  const [u] = await sql<Row[]>`SELECT * FROM users WHERE lower(email) = ${p.data.email}`;
  if (u?.locked_until && new Date(u.locked_until) > new Date()) { await verifyPassword(p.data.password, null); return { error: "locked" }; }
  const ok = await verifyPassword(p.data.password, u?.password_hash ?? null);
  if (!u || !ok || u.status !== "active") {
    if (u) {
      const fails = u.failed_logins + 1;
      await sql`UPDATE users SET failed_logins = ${fails}, locked_until = ${fails >= 8 ? sql`now() + interval '15 minutes'` : null} WHERE id = ${u.id}`;
    }
    return { error: "invalid" };
  }
  await sql`UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ${u.id}`;
  await createSession(u.id);
  await audit(u.id, "user.login", "user", u.id);
  const staff = ["super_admin", "content_manager", "support_manager"].includes(u.role);
  redirect(staff && fd.get("admin") ? "/admin" : safeNext(String(fd.get("next") ?? ""), locale));
}

export async function logoutAction(fd: FormData) {
  const locale = loc(fd);
  await destroySession();
  redirect(`/${locale}`);
}

export async function forgotAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const locale = loc(fd);
  if (!(await rateLimit(`forgot:${await clientIpHash()}`, 5, 3600))) return { error: "rate" };
  const p = email.safeParse(fd.get("email"));
  if (!p.success) return { error: "email" };
  const [u] = await sql<Row[]>`SELECT id, email, name FROM users WHERE lower(email) = ${p.data} AND status = 'active'`;
  if (u) await sendReset(u as any, locale);
  return { ok: "resetSent" }; // same answer whether or not the account exists
}

export async function resetAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const locale = loc(fd);
  const pw = password.safeParse(fd.get("password"));
  if (!pw.success) return { error: "password" };
  const uid = await checkEmailToken(String(fd.get("token") ?? ""), "reset", true);
  if (!uid) return { error: "resetFail" };
  await sql`UPDATE users SET password_hash = ${await hashPassword(pw.data)}, failed_logins = 0, locked_until = NULL, email_verified_at = COALESCE(email_verified_at, now()) WHERE id = ${uid}`;
  await destroyAllSessions(uid);
  await audit(uid, "user.password_reset", "user", uid);
  redirect(`/${locale}/login?reset=1`);
}

export async function resendVerificationAction(fd: FormData) {
  const locale = loc(fd);
  const u = await getUser();
  if (u && !u.emailVerified && (await rateLimit(`resend:${u.id}`, 3, 3600))) await sendVerification(u, locale);
  redirect(`/${locale}/account?verifySent=1`);
}

export async function updateProfileAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const u = await getUser();
  if (!u) return { error: "server" };
  const p = z.object({ name: z.string().trim().min(2).max(120), language: z.enum(["en", "fr", "ar"]) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "name" };
  await sql`UPDATE users SET name = ${p.data.name}, preferred_language = ${p.data.language} WHERE id = ${u.id}`;
  return { ok: "saved" };
}

export async function changePasswordAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const u = await getUser();
  if (!u) return { error: "server" };
  if (!(await rateLimit(`chpw:${u.id}`, 10, 3600))) return { error: "rate" };
  const pw = password.safeParse(fd.get("password"));
  if (!pw.success) return { error: "password" };
  const [r] = await sql<Row[]>`SELECT password_hash FROM users WHERE id = ${u.id}`;
  if (r.password_hash && !(await verifyPassword(String(fd.get("current") ?? ""), r.password_hash))) return { error: "wrongPassword" };
  await sql`UPDATE users SET password_hash = ${await hashPassword(pw.data)} WHERE id = ${u.id}`;
  await audit(u.id, "user.password_change", "user", u.id);
  return { ok: "passwordChanged" };
}

export async function requestDeletionAction(_: AuthState, fd: FormData): Promise<AuthState> {
  const u = await getUser();
  if (!u) return { error: "server" };
  await sql`UPDATE users SET deletion_requested_at = now() WHERE id = ${u.id}`;
  await audit(u.id, "user.deletion_requested", "user", u.id);
  await sendTemplate("deletion", u.email, loc(fd), { name: u.name });
  return { ok: "deleteRequested" };
}
