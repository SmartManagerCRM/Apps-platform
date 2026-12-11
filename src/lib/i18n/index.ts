import { cache } from "react";
import en, { type Dict } from "./en";
import fr from "./fr";
import ar from "./ar";
import { sql } from "../db";
import type { Locale } from "./config";

export * from "./config";
const dicts: Record<Locale, Dict> = { en, fr, ar };

function get(obj: any, path: string): any {
  return path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
}
function set(obj: any, path: string, value: string) {
  const parts = path.split(".");
  let o = obj;
  parts.slice(0, -1).forEach((k) => (o = o[k] ??= {}));
  o[parts[parts.length - 1]] = value;
}

let overridesCache: { at: number; data: Record<string, Record<string, string>> } | null = null;
async function overrides(): Promise<Record<string, Record<string, string>>> {
  if (overridesCache && Date.now() - overridesCache.at < 30_000) return overridesCache.data;
  const data: Record<string, Record<string, string>> = { en: {}, fr: {}, ar: {} };
  try {
    for (const r of await sql`SELECT locale, key, value FROM ui_overrides`) data[r.locale][r.key] = r.value;
  } catch { /* table may not exist yet during first build */ }
  overridesCache = { at: Date.now(), data };
  return data;
}
export function clearOverridesCache() { overridesCache = null; }

/** Returns the dictionary for a locale, with admin-managed overrides applied. */
export const getDict = cache(async (locale: Locale): Promise<Dict> => {
  const ov = (await overrides())[locale] ?? {};
  if (!Object.keys(ov).length) return dicts[locale];
  const copy = structuredClone(dicts[locale]);
  for (const [k, v] of Object.entries(ov)) if (typeof get(copy, k) === "string") set(copy, k, v);
  return copy;
});

/** Flatten a dictionary to dotted keys → string values (used by the admin translation manager and tests). */
export function flatten(obj: any, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else if (v && typeof v === "object") Object.assign(out, flatten(v, key));
  }
  return out;
}
export const baseDicts = dicts;
export const fmt = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
export type { Dict };
