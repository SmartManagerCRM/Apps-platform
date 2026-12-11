import { NextResponse } from "next/server";
import { getUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export async function GET() {
  const u = await getUser();
  return NextResponse.json({ user: u ? { name: u.name } : null }, { headers: { "Cache-Control": "private, no-store" } });
}
