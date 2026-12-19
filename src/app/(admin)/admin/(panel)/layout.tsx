import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { LogoMark } from "@/components/Logo";
import { can, getUser, STAFF_ROLES, type Module } from "@/lib/session";

const NAV: { href: string; label: string; mod: Module; group?: string }[] = [
  { href: "/admin", label: "Dashboard", mod: "dashboard" },
  { href: "/admin/r/products", label: "Products", mod: "products" },
  { href: "/admin/r/categories", label: "Categories", mod: "categories" },
  { href: "/admin/translations?tab=content", label: "Product translations", mod: "translations" },
  { href: "/admin/r/plans", label: "Pricing & models", mod: "pricing" },
  { href: "/admin/r/media", label: "Screenshots & media", mod: "media" },
  { href: "/admin/r/downloads", label: "Downloads & versions", mod: "downloads" },
  { href: "/admin/app-users", label: "App users (live)", mod: "app_users" },
  { href: "/admin/customers", label: "Customers", mod: "customers" },
  { href: "/admin/purchases", label: "Purchases", mod: "purchases" },
  { href: "/admin/subscriptions", label: "Subscriptions", mod: "subscriptions" },
  { href: "/admin/promotions", label: "Promotions & Discounts", mod: "promotions", group: "Marketing" },
  { href: "/admin/r/licenses", label: "Licenses", mod: "licenses" },
  { href: "/admin/r/faqs", label: "FAQ", mod: "faq" },
  { href: "/admin/r/pages", label: "Website pages", mod: "pages" },
  { href: "/admin/messages", label: "Contact messages", mod: "messages" },
  { href: "/admin/seo", label: "SEO", mod: "seo" },
  { href: "/admin/translations", label: "Languages & UI text", mod: "languages" },
  { href: "/admin/r/legal", label: "Legal pages", mod: "legal" },
  { href: "/admin/payments", label: "Payment providers", mod: "payments" },
  { href: "/admin/settings", label: "Website settings", mod: "settings" },
  { href: "/admin/users", label: "Staff & roles", mod: "users" },
  { href: "/admin/audit", label: "Audit log", mod: "audit" },
];

export default async function Panel({ children }: { children: React.ReactNode }) {
  const u = await getUser();
  if (!u || !STAFF_ROLES.includes(u.role)) redirect("/admin/login");
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="bg-navy text-slate-200 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <div className="flex items-center gap-2.5 px-5 py-5 text-white"><LogoMark className="h-8 w-8" /><span className="font-bold">Admin</span></div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {NAV.filter((n) => can(u.role, n.mod)).map((n) => (
            <div key={n.href} className="contents">
              {n.group && <span className="hidden px-3 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 lg:block">{n.group}</span>}
              <Link href={n.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-white/10">{n.label}</Link>
            </div>
          ))}
        </nav>
        <div className="hidden border-t border-white/10 p-4 text-xs lg:block">
          <p className="truncate" dir="ltr">{u.email}</p><p className="mt-0.5 text-slate-400">{u.role.replace("_", " ")}</p>
          <form action={logoutAction} className="mt-3"><input type="hidden" name="locale" value="en" /><button className="rounded-lg border border-white/20 px-3 py-1.5 hover:bg-white/10">Sign out</button></form>
        </div>
      </aside>
      <main className="min-w-0 p-4 sm:p-8">{children}</main>
    </div>
  );
}
