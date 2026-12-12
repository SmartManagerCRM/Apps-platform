"use client";
import { useEffect } from "react";

/** Remembers the visitor's language (essential first-party cookie). Done in the browser so that public pages carry no
 *  Set-Cookie header, which would otherwise make every page uncacheable. */
export default function LangMemory({ locale }: { locale: string }) {
  useEffect(() => {
    if (!document.cookie.split("; ").includes(`sm_lang=${locale}`)) {
      document.cookie = `sm_lang=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    }
  }, [locale]);
  return null;
}
