export const locales = ["en", "fr", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const rtlLocales: Locale[] = ["ar"];
export const dirOf = (l: Locale) => (rtlLocales.includes(l) ? "rtl" : "ltr");
export const isLocale = (v: string | undefined): v is Locale => !!v && (locales as readonly string[]).includes(v);
export const localeNames: Record<Locale, string> = { en: "English", fr: "Français", ar: "العربية" };
export const ogLocale: Record<Locale, string> = { en: "en_US", fr: "fr_FR", ar: "ar_AR" };
export const LOCALE_COOKIE = "sm_lang";

/** Pick the localized value from a translations JSONB object, falling back to English. */
export function pick<T = any>(tr: Record<string, any> | null | undefined, locale: Locale): T {
  const en = tr?.en ?? {};
  const loc = tr?.[locale] ?? {};
  return { ...en, ...Object.fromEntries(Object.entries(loc).filter(([, v]) => v !== "" && v != null && !(Array.isArray(v) && !v.length))) } as T;
}
