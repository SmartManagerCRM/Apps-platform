import { NextRequest, NextResponse } from "next/server";

const locales = ["en", "fr", "ar"];
const COOKIE = "sm_lang";

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const first = pathname.split("/")[1];

  if (locales.includes(first)) {
    const h = new Headers(req.headers);
    h.set("x-pathname", pathname);
    // No Set-Cookie here: a response that sets cookies can never be cached. The language is remembered client-side (<LangMemory />).
    return NextResponse.next({ request: { headers: h } });
  }

  const saved = req.cookies.get(COOKIE)?.value;
  let locale = saved && locales.includes(saved) ? saved : "en";
  if (!saved) {
    const accept = req.headers.get("accept-language")?.toLowerCase() ?? "";
    const m = accept.split(",").map((s) => s.trim().slice(0, 2)).find((l) => locales.includes(l));
    if (m) locale = m;
  }
  const url = req.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  url.search = search;
  return NextResponse.redirect(url, 307);
}

export const config = {
  // Skip Next internals, API routes, admin (not localized), and files with extensions (assets, robots.txt, sitemap.xml)
  matcher: ["/((?!api|admin|_next|media|.*\\..*).*)"],
};
