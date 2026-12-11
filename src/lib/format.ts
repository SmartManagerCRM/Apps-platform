import type { Locale } from "./i18n/config";
const nf = (l: Locale) => (l === "ar" ? "ar-u-nu-latn" : l);
export const fmtDate = (d: Date | string | null | undefined, l: Locale) => (d ? new Intl.DateTimeFormat(nf(l), { dateStyle: "medium" }).format(new Date(d)) : "—");
export const fmtMoney = (a: number | string | null, cur: string | null, l: Locale) => (a == null ? "—" : new Intl.NumberFormat(nf(l), { style: "currency", currency: cur || "USD" }).format(Number(a)));
