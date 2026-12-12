import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import AccountNav from "@/components/AccountShell";
import { logoutAction, resendVerificationAction } from "@/app/actions/auth";
import { getDict } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export const dynamic = "force-dynamic"; // per-user page: never cached or shared
export default async function AccountLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await getUser();
  if (!user) redirect(`/${locale}/login?next=/${locale}/account`);
  const t = await getDict(locale);
  const n = t.account.nav;
  return (
    <div className="bg-surface">
      <div className="container-x py-8 sm:py-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold sm:text-3xl">{t.account.title}</h1>
          <form action={logoutAction}><input type="hidden" name="locale" value={locale} /><button className="btn-outline btn-sm">{t.nav.signOut}</button></form>
        </div>
        {!user.emailVerified && (
          <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <span>{t.account.verifyBanner}</span>
            <form action={resendVerificationAction}><input type="hidden" name="locale" value={locale} /><button className="font-semibold underline">{t.auth.resendVerify}</button></form>
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
          <AccountNav locale={locale} items={[{ href: "", label: n.overview }, { href: "/products", label: n.products }, { href: "/downloads", label: n.downloads }, { href: "/purchases", label: n.purchases }, { href: "/subscriptions", label: n.subscriptions }, { href: "/licenses", label: n.licenses }, { href: "/settings", label: n.settings }]} />
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
