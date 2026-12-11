import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "./env";

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (key) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM ?? "SmartManager <no-reply@smartmanager.me>", to, subject, text }),
    });
    if (!res.ok) console.error("[mail] Resend error", res.status, await res.text().catch(() => ""));
    return res.ok;
  }
  if (env.appEnv !== "production") {
    // Development only: write to a local outbox so flows can be tested without an email provider.
    const dir = join(env.storageDir, "dev-outbox");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${Date.now()}-${to.replace(/[^a-z0-9@.]/gi, "_")}.json`), JSON.stringify({ to, subject, text }, null, 2));
    return true;
  }
  console.error("[mail] RESEND_API_KEY missing in production; email not sent");
  return false;
}
