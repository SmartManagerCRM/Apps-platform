export const env = {
  isProd: process.env.NODE_ENV === "production",
  appEnv: process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
  siteUrl: (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  storageDir: process.env.STORAGE_DIR ?? "./storage",
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? 512),
};
export function appSecret(): string {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) {
    throw new Error("APP_SECRET must be set (>= 32 chars). Generate one with: openssl rand -hex 32");
  }
  return s;
}
