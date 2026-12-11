"use server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, clientIpHash } from "@/lib/request";
import { sendMail } from "@/lib/mailer";
import { isLocale } from "@/lib/i18n/config";

export type ContactState = { ok?: boolean; error?: "rate" | "spam" | "server"; fields?: Partial<Record<"name" | "email" | "subject" | "message", true>> };

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(10).max(5000),
});

async function turnstileOk(token: string | null, ip: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // optional layer
  if (!token) return false;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  }).then((x) => x.json()).catch(() => ({ success: false }));
  return !!r.success;
}

export async function submitContact(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const ipHash = await clientIpHash();
  // 1. Honeypot (hidden field humans never fill) and minimum fill time
  const filledMs = Date.now() - Number(fd.get("ts") ?? 0);
  if (fd.get("website") || !(filledMs > 2500 && filledMs < 86_400_000)) return { error: "spam" };
  // 2. Rate limit per IP
  if (!(await rateLimit(`contact:${ipHash}`, 5, 3600))) return { error: "rate" };
  // 3. Server-side validation
  const parsed = schema.safeParse(Object.fromEntries(["name", "email", "subject", "message"].map((k) => [k, fd.get(k) ?? ""])));
  if (!parsed.success) {
    const fields: ContactState["fields"] = {};
    for (const i of parsed.error.issues) fields[i.path[0] as "name"] = true;
    return { fields };
  }
  const d = parsed.data;
  // 4. Optional Cloudflare Turnstile
  if (!(await turnstileOk(String(fd.get("cf-turnstile-response") ?? "") || null, await clientIp()))) return { error: "spam" };
  // 5. Content heuristics
  const links = (d.message.match(/https?:\/\//gi) ?? []).length;
  const status = links > 3 ? "spam" : "new";
  const locale = String(fd.get("locale"));
  try {
    await sql`INSERT INTO contact_messages (name, email, subject, message, locale, status, ip_hash)
              VALUES (${d.name}, ${d.email}, ${d.subject}, ${d.message}, ${isLocale(locale) ? locale : "en"}, ${status}, ${ipHash})`;
    if (status === "new") {
      void sendMail(process.env.CONTACT_INBOX ?? "support@smartmanager.me", `[Website contact] ${d.subject}`.replace(/[\r\n]+/g, " "),
        `From: ${d.name} <${d.email}>\nLanguage: ${locale}\n\n${d.message}`).catch(() => {});
    }
    return { ok: true };
  } catch (e) {
    console.error("[contact] insert failed", e);
    return { error: "server" };
  }
}
