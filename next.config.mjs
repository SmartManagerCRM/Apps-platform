/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com" + (process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"),
      "frame-src https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://challenges.cloudflare.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];
const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["postgres"],
  // Some CDN/static layers (Hostinger's edge) 404 browser requests for chunk paths containing "[locale]" or "(group)".
  // Emit client chunk filenames without brackets/parentheses: app/(site)/[locale]/page -> app/site/_locale_/page.
  webpack(config, { isServer }) {
    if (!isServer && config.output) {
      const orig = config.output.filename;
      const safe = (n) => n.replace(/\[([^\]]+)\]/g, "_$1_").replace(/[()]/g, "");
      config.output.filename = (pathData, assetInfo) => {
        const tpl = typeof orig === "function" ? orig(pathData, assetInfo) : orig;
        const name = pathData.chunk?.name;
        return name && typeof tpl === "string" ? tpl.replace("[name]", safe(name)) : tpl;
      };
    }
    return config;
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/_next/static/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};
export default nextConfig;
