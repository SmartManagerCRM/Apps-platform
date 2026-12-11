import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getUser } from "@/lib/session";
import { getAdapter } from "@/lib/payments/registry";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpHash } from "@/lib/request";
import { env } from "@/lib/env";
import { isLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

/** Creates a PENDING order and redirects to the provider's hosted checkout. Never grants access. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ planId: string }> }) {
  const { planId } = await params;
  // CSRF: state-changing request must originate from our own site
  const origin = req.headers.get("origin");
  if (origin && origin !== env.siteUrl && origin !== req.nextUrl.origin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(planId)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!(await rateLimit(`checkout:${await clientIpHash()}`, 20, 600))) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const form = await req.formData().catch(() => null);
  const l = String(form?.get("locale") ?? "en");
  const locale = isLocale(l) ? l : "en";
  const [plan] = await sql`SELECT pl.*, pr.key AS provider_key, pr.enabled FROM pricing_plans pl JOIN payment_providers pr ON pr.id = pl.provider_id
    JOIN products p ON p.id = pl.product_id WHERE pl.id = ${planId} AND pl.published AND p.published AND p.status IN ('available','beta')`;
  const adapter = plan ? getAdapter(plan.provider_key) : null;
  if (!plan || !plan.enabled || !adapter || !plan.checkout_url) return NextResponse.redirect(new URL(`/${locale}/products`, env.siteUrl), 303);

  const user = await getUser();
  const [order] = await sql`INSERT INTO orders (user_id, email, product_id, plan_id, provider_id, amount, currency, status)
    VALUES (${user?.id ?? null}, ${user?.email ?? ""}, ${plan.product_id}, ${plan.id}, ${plan.provider_id}, ${plan.price_amount}, ${plan.currency}, 'pending') RETURNING id`;
  const url = await adapter.createCheckoutUrl({
    orderId: order.id, email: user?.email,
    successUrl: `${env.siteUrl}/${locale}/checkout/success`, cancelUrl: `${env.siteUrl}/${locale}/checkout/cancel`,
    plan: { id: plan.id, code: plan.code, checkoutUrl: plan.checkout_url, providerProductRef: plan.provider_product_ref },
  });
  return NextResponse.redirect(url, 303);
}
