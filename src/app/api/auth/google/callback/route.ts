import { NextRequest, NextResponse } from "next/server";
import { sql, Row } from "@/lib/db";
import { createSession } from "@/lib/session";
import { safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";
import { isLocale } from "@/lib/i18n/config";
import { audit } from "@/lib/audit";
import { googleEnabled, googleEndpoints, googleRedirectUri } from "@/lib/google";
import { safeNext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const c = req.cookies.get("sm_lang")?.value;
  const locale = isLocale(c) ? c : "en";
  const fail = () => NextResponse.redirect(new URL(`/${locale}/login?error=google`, env.siteUrl));
  const code = req.nextUrl.searchParams.get("code"), state = req.nextUrl.searchParams.get("state"), saved = req.cookies.get("sm_oauth_state")?.value;
  if (!code || !state || !saved || !safeEqual(state, saved)) return fail();
  const id = process.env.GOOGLE_CLIENT_ID, secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!googleEnabled() || !id || !secret) return fail();

  const tok = await fetch(googleEndpoints().token, { method: "POST", body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: googleRedirectUri(), grant_type: "authorization_code" }) })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!tok?.id_token) return fail();
  // id_token received directly from Google's token endpoint over TLS (OIDC Core §3.1.3.7 permits skipping signature validation in this case)
  const claims = JSON.parse(Buffer.from(String(tok.id_token).split(".")[1], "base64url").toString());
  if (claims.aud !== id || !["https://accounts.google.com", "accounts.google.com"].includes(claims.iss) || claims.exp * 1000 < Date.now() || !claims.email_verified || !claims.email) return fail();

  const email = String(claims.email).toLowerCase();
  let [u] = await sql<Row[]>`SELECT * FROM users WHERE google_sub = ${claims.sub} OR lower(email) = ${email} LIMIT 1`;
  if (u && u.status !== "active") return fail();
  if (!u) [u] = await sql<Row[]>`INSERT INTO users (email, name, google_sub, email_verified_at, preferred_language) VALUES (${email}, ${claims.name ?? ""}, ${claims.sub}, now(), ${locale}) RETURNING *`;
  else await sql`UPDATE users SET google_sub = COALESCE(google_sub, ${claims.sub}), email_verified_at = COALESCE(email_verified_at, now()) WHERE id = ${u.id}`;
  await createSession(u.id);
  await audit(u.id, "user.login_google", "user", u.id);
  const dest = safeNext(req.cookies.get("sm_oauth_next")?.value ?? "", locale);
  const res = NextResponse.redirect(new URL(dest, env.siteUrl));
  res.cookies.delete("sm_oauth_state"); res.cookies.delete("sm_oauth_next");
  return res;
}
