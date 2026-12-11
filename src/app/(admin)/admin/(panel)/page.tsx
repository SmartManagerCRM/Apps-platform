import Link from "next/link";
import { PageTitle } from "@/components/admin/AdminUI";
import { sql } from "@/lib/db";
import { can, requireStaff } from "@/lib/session";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const u = await requireStaff("dashboard");
  const sp = await searchParams;
  const [[c]] = await Promise.all([sql`SELECT
      (SELECT count(*) FROM products WHERE published)::int AS products,
      (SELECT count(*) FROM users WHERE role = 'customer' AND status = 'active')::int AS customers,
      (SELECT count(*) FROM orders WHERE status = 'paid')::int AS orders,
      (SELECT count(*) FROM subscriptions WHERE status = 'active')::int AS subs,
      (SELECT count(*) FROM contact_messages WHERE status = 'new')::int AS messages,
      (SELECT count(*) FROM download_logs WHERE result = 'granted' AND created_at > now() - interval '30 days')::int AS downloads,
      (SELECT count(*) FROM users WHERE deletion_requested_at IS NOT NULL AND status = 'active')::int AS deletions`]);
  const tiles: [string, number, string, Parameters<typeof can>[1]][] = [
    ["Published products", c.products, "/admin/r/products", "products"], ["Customers", c.customers, "/admin/customers", "customers"], ["Paid orders", c.orders, "/admin/purchases", "purchases"],
    ["Active subscriptions", c.subs, "/admin/subscriptions", "subscriptions"], ["New messages", c.messages, "/admin/messages", "messages"], ["Downloads (30 days)", c.downloads, "/admin/audit", "audit"], ["Deletion requests", c.deletions, "/admin/customers?deletion=1", "customers"],
  ];
  return (
    <>
      <PageTitle title="Dashboard" sub={`Signed in as ${u.email} (${u.role.replace("_", " ")})`} />
      {sp.denied && <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Your role does not have access to that module.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.filter((t) => can(u.role, t[3])).map(([l, n, href]) => <Link key={l} href={href} className="card p-5 hover:shadow-lg"><p className="text-xs font-semibold uppercase text-ink-muted">{l}</p><p className="mt-1 text-3xl font-extrabold">{n}</p></Link>)}
      </div>
    </>
  );
}
