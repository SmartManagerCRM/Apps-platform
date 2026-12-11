import { headers } from "next/headers";
import { hashIp } from "./crypto";

export async function clientIp(): Promise<string> {
  const h = await headers();
  // Behind Cloudflare, cf-connecting-ip is authoritative. Origin must only accept Cloudflare traffic.
  return h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? h.get("x-real-ip") ?? "0.0.0.0";
}
export async function clientIpHash() { return hashIp(await clientIp()); }
export async function userAgent() { return ((await headers()).get("user-agent") ?? "").slice(0, 300); }
