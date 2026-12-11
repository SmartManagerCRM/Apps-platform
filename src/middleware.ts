import { NextRequest, NextResponse } from "next/server";

const locales = ["en", "fr", "ar"];
const COOKIE = "sm_lang";

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const first = pathname.split("/")[1];

  if (locales.includes(first)) {
    const h = new Headers(req.headers);
    h.set("x-pathname", pathname);
    const res = NextResponse.next({ request: { headers: h } });
    // Persist language across navigation (essential, first-party cookie)
    if (req.cookies.get(COOKIE)?.value !== first) {
      res.cookies.set(COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    }
    return res;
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
