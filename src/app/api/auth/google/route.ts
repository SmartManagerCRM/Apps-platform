import { NextRequest, NextResponse } from "next/server";
import { randomToken } from "@/lib/crypto";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id || !process.env.GOOGLE_CLIENT_SECRET) return NextResponse.redirect(new URL("/en/login", env.siteUrl));
  const state = randomToken(16);
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({ client_id: id, redirect_uri: `${env.siteUrl}/api/auth/google/callback`, response_type: "code", scope: "openid email profile", state, prompt: "select_account" }).toString();
  const res = NextResponse.redirect(u);
  res.cookies.set("sm_oauth_state", state, { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/api/auth/google", maxAge: 600 });
  void req;
  return res;
}
