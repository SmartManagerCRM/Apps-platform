import type { Metadata } from "next";
import "../globals.css";

export const metadata: Metadata = { title: "SmartManager Admin", robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <html lang="en" dir="ltr"><body className="bg-surface">{children}</body></html>;
}
