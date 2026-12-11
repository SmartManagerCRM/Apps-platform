"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AccountNav({ locale, items }: { locale: string; items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Account" className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
      {items.map((i) => {
        const href = `/${locale}/account${i.href}`;
        const active = i.href === "" ? path === href : path.startsWith(href);
        return <Link key={i.href} href={href} aria-current={active ? "page" : undefined}
          className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium transition ${active ? "bg-brand text-white" : "text-navy hover:bg-brand-50"}`}>{i.label}</Link>;
      })}
    </nav>
  );
}
