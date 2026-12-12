"use client";
import { useEffect } from "react";

/** License form UX: expiry is required for limited-time licenses and disabled for lifetime licenses. */
export default function LicenseTypeSync() {
  useEffect(() => {
    const type = document.getElementById("f-license_type") as HTMLSelectElement | null;
    const exp = document.getElementById("f-expires_at") as HTMLInputElement | null;
    if (!type || !exp) return;
    const sync = () => { exp.required = type.value === "limited"; exp.disabled = type.value === "lifetime"; if (type.value === "lifetime") exp.value = ""; };
    sync(); type.addEventListener("change", sync);
    return () => type.removeEventListener("change", sync);
  }, []);
  return null;
}
