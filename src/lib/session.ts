import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql, Row } from "./db";
import { randomToken, sha256 } from "./crypto";
import { env } from "./env";
import { clientIpHash, userAgent } from "./request";

const COOKIE = "sm_session";
const TTL_DAYS = 30;

export type SessionUser = { id: string; email: string; name: string; role: string; emailVerified: boolean; preferredLanguage: string };

export async function createSession(userId: string) {
  const token = randomToken();
  await sql`INSERT INTO sessions (user_id, token_hash, expires_at, ip_hash, user_agent)
            VALUES (${userId}, ${sha256(token)}, now() + ${TTL_DAYS + " days"}::interval, ${await clientIpHash()}, ${await userAgent()})`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/", maxAge: TTL_DAYS * 86400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await sql`DELETE FROM sessions WHERE token_hash = ${sha256(t)}`;
  jar.delete(COOKIE);
}

export async function destroyAllSessions(userId: string) {
  await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
}

export const getUser = cache(async (): Promise<SessionUser | null> => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [r] = await sql<Row[]>`
    SELECT u.id, u.email, u.name, u.role, u.email_verified_at, u.preferred_language
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${sha256(t)} AND s.expires_at > now() AND u.status = 'active'`;
  if (!r) return null;
  return { id: r.id, email: r.email, name: r.name, role: r.role, emailVerified: !!r.email_verified_at, preferredLanguage: r.preferred_language };
});

// ---- Role-based access control for /admin ----
export type Module =
  | "dashboard" | "products" | "categories" | "translations" | "pricing" | "media" | "downloads" | "customers"
  | "purchases" | "subscriptions" | "licenses" | "faq" | "pages" | "messages" | "seo" | "languages" | "legal" | "settings"
  | "payments" | "users" | "audit" | "app_users" | "promotions";

const CONTENT: Module[] = ["dashboard", "products", "categories", "translations", "pricing", "media", "downloads", "faq", "pages", "seo", "languages", "legal"];
const SUPPORT: Module[] = ["dashboard", "customers", "app_users", "purchases", "subscriptions", "licenses", "messages", "downloads"];
export const ROLE_MODULES: Record<string, Module[] | "all"> = {
  super_admin: "all",
  content_manager: CONTENT,
  support_manager: SUPPORT,
};
export const STAFF_ROLES = Object.keys(ROLE_MODULES);

export function can(role: string | undefined, mod: Module): boolean {
  const m = role ? ROLE_MODULES[role] : undefined;
  return m === "all" || (Array.isArray(m) && m.includes(mod));
}

/** Server-side authorization. Use at the top of every admin page and every admin server action. */
export async function requireStaff(mod: Module): Promise<SessionUser> {
  const u = await getUser();
  if (!u || !STAFF_ROLES.includes(u.role)) redirect("/admin/login");
  if (!can(u.role, mod)) redirect("/admin?denied=1");
  return u;
}
