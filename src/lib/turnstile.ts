/** Cloudflare Turnstile. The site key is read at RUNTIME (so keys can be added without a rebuild); the secret never leaves the server. */
export const turnstileSiteKey = () => process.env.TURNSTILE_SITE_KEY || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
export const turnstileEnabled = () => !!(turnstileSiteKey() && process.env.TURNSTILE_SECRET_KEY);

/** Verifies a widget token with Cloudflare. When Turnstile is not configured it is a no-op (returns true). */
export async function verifyTurnstile(token: string | null | undefined, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !turnstileSiteKey()) return true; // not configured → layer disabled
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== "0.0.0.0") body.set("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(8000) });
    const j = (await r.json()) as { success?: boolean };
    return !!j.success;
  } catch { return false; } // fail closed
}
