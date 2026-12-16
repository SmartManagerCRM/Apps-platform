"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Re-reads the page data every `seconds` while the tab is visible, so new users and payments show up by themselves. */
export default function LiveRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  const [at, setAt] = useState<string>("");
  useEffect(() => {
    const tick = () => { if (!document.hidden) { router.refresh(); setAt(new Date().toLocaleTimeString()); } };
    setAt(new Date().toLocaleTimeString());
    const id = setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [router, seconds]);
  return <span className="chip bg-emerald-50 text-emerald-700" role="status">● Live · updated {at}</span>;
}
