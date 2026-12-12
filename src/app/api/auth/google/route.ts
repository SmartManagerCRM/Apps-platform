import { NextRequest, NextResponse } from "next/server";
import { randomToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import { googleEnabled, googleEndpoints, googleRedirectUri } from "@/lib/google";
import { isLocale } from "@/lib/i18n/config";
import { safeNext } from "@/lib/auth";

export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const lang = req.cookies.get("sm_lang")?.value;
  const locale = isLocale(lang) ? lang : "en";
  if (!googleEnabled()) return NextResponse.redirect(new URL(`/${locale}/login`, env.siteUrl));
  const state = randomToken(16);
  const u = new URL(googleEndpoints().auth);
  u.search = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: googleRedirectUri(), response_type: "code", scope: "openid email profile", state, prompt: "select_account" }).toString();
  const res = NextResponse.redirect(u);
  const opts = { httpOnly: true, secure: env.isProd, sameSite: "lax" as const, path: "/api/auth/google", maxAge: 600 };
  res.cookies.set("sm_oauth_state", state, opts);
  // where to land after sign-in (validated again in the callback)
  res.cookies.set("sm_oauth_next", safeNext(req.nextUrl.searchParams.get("next") ?? "", locale), opts);
  return res;
}
