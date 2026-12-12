import { turnstileEnabled, turnstileSiteKey } from "@/lib/turnstile";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";
import { baseDicts } from "@/lib/i18n";
import { getUser, STAFF_ROLES } from "@/lib/session";

export default async function AdminLogin() {
  const u = await getUser();
  if (u && STAFF_ROLES.includes(u.role)) redirect("/admin");
  return <AuthShell title="Administration"><LoginForm t={baseDicts.en.auth} locale="en" google={false} admin turnstileKey={turnstileEnabled() ? turnstileSiteKey() : ""} /></AuthShell>;
}
