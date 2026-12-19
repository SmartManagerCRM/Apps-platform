import { NextResponse } from "next/server";
import { getUser, can } from "@/lib/session";
import { exportAnalyticsCsv } from "@/lib/promotions";

export const dynamic = "force-dynamic";
const day = (v: string | null, end = false) => (v ? String(Date.parse(v + (end ? "T23:59:59Z" : "T00:00:00Z"))) : "");

/** CSV export of the filtered analytics. Staff with the promotions permission only. */
export async function GET(req: Request) {
  const u = await getUser();
  if (!u || !can(u.role, "promotions")) return new NextResponse("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const res = await exportAnalyticsCsv({ promotionId: sp.get("promotionId") ?? "", productId: sp.get("productId") ?? "", country: (sp.get("country") ?? "").slice(0, 2), planId: sp.get("planId") ?? "", from: day(sp.get("from")), to: day(sp.get("to"), true), groupBy: sp.get("groupBy") ?? "promotion" });
  if (!res || !res.ok) return new NextResponse("The activation service is not available.", { status: 502 });
  return new NextResponse(await res.text(), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="promotions-analytics.csv"', "cache-control": "no-store" } });
}
