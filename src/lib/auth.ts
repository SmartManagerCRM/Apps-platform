import { sql, Row } from "./db";
import { randomToken, sha256 } from "./crypto";
import { sendTemplate } from "./emails";
import type { Locale } from "./i18n/config";

export async function issueEmailToken(userId: string, kind: "verify" | "reset"): Promise<string> {
  const token = randomToken();
  const ttl = kind === "verify" ? "24 hours" : "1 hour";
  await sql`UPDATE email_tokens SET used_at = now() WHERE user_id = ${userId} AND kind = ${kind} AND used_at IS NULL`;
  await sql`INSERT INTO email_tokens (user_id, kind, token_hash, expires_at) VALUES (${userId}, ${kind}, ${sha256(token)}, now() + ${ttl}::interval)`;
  return token;
}

/** Returns the user id if the token is valid and unused; marks it used when `consume` is true. */
export async function checkEmailToken(token: string, kind: "verify" | "reset", consume: boolean): Promise<string | null> {
  const h = sha256(token);
  if (consume) {
    const [r] = await sql<Row[]>`UPDATE email_tokens SET used_at = now() WHERE token_hash = ${h} AND kind = ${kind} AND used_at IS NULL AND expires_at > now() RETURNING user_id`;
    return r?.user_id ?? null;
  }
  const [r] = await sql<Row[]>`SELECT user_id FROM email_tokens WHERE token_hash = ${h} AND kind = ${kind} AND used_at IS NULL AND expires_at > now()`;
  return r?.user_id ?? null;
}

export async function sendVerification(user: { id: string; email: string; name: string }, locale: Locale) {
  const token = await issueEmailToken(user.id, "verify");
  await sendTemplate("verify", user.email, locale, { name: user.name, path: `/${locale}/verify-email?token=${token}` });
}
export async function sendReset(user: { id: string; email: string; name: string }, locale: Locale) {
  const token = await issueEmailToken(user.id, "reset");
  await sendTemplate("reset", user.email, locale, { name: user.name, path: `/${locale}/reset-password?token=${token}` });
}

export const safeNext = (n: string | null | undefined, locale: string) =>
  n && /^\/[a-z]{2}\/[A-Za-z0-9\-_/]*$/.test(n) && !n.startsWith("//") ? n : `/${locale}/account`;
