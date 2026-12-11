import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
export default function robots(): MetadataRoute.Robots {
  const prod = env.appEnv === "production";
  return prod
    ? { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/*/account", "/*/login", "/*/register", "/*/checkout/"] }], sitemap: `${env.siteUrl}/sitemap.xml` }
    : { rules: [{ userAgent: "*", disallow: "/" }] }; // never index staging/dev
}
