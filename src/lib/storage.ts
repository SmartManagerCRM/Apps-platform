import { mkdirSync, createReadStream, existsSync, statSync, unlinkSync } from "node:fs";
import { resolve, join } from "node:path";
import { env } from "./env";

const KEY = /^[a-f0-9-]{36}$/;
export const filesDir = () => { const d = resolve(env.storageDir, "files"); mkdirSync(d, { recursive: true }); return d; };
export const pathForKey = (key: string) => { if (!KEY.test(key)) throw new Error("bad key"); return join(filesDir(), key); };
export const fileExists = (key: string) => KEY.test(key) && existsSync(pathForKey(key));
export const openFile = (key: string) => ({ stream: createReadStream(pathForKey(key)), size: statSync(pathForKey(key)).size });
export const removeFile = (key: string) => { try { if (KEY.test(key)) unlinkSync(pathForKey(key)); } catch { /* already gone */ } };

/** Allowed package types. APK/AAB are deliberately excluded: Android apps are linked to their official store listing. */
export const ALLOWED_EXT: Record<string, number[][] | null> = {
  ".exe": [[0x4d, 0x5a]], ".msi": [[0xd0, 0xcf, 0x11, 0xe0]], ".zip": [[0x50, 0x4b, 0x03, 0x04]], ".pkg": [[0x78, 0x61, 0x72, 0x21]],
  ".deb": [[0x21, 0x3c, 0x61, 0x72, 0x63, 0x68, 0x3e]], ".rpm": [[0xed, 0xab, 0xee, 0xdb]], ".appimage": [[0x7f, 0x45, 0x4c, 0x46]],
  ".gz": [[0x1f, 0x8b]], ".tgz": [[0x1f, 0x8b]], ".7z": [[0x37, 0x7a, 0xbc, 0xaf]], ".dmg": null,
};
export function extOf(name: string) { const m = name.toLowerCase().match(/\.[a-z0-9]+$/); return m ? m[0] : ""; }
export function magicOk(ext: string, head: Buffer) {
  const sigs = ALLOWED_EXT[ext];
  if (sigs === undefined) return false;
  if (sigs === null) return true; // formats without a reliable header (dmg) are allowed by extension + size only
  return sigs.some((s) => s.every((b, i) => head[i] === b));
}
export const safeFileName = (n: string) => n.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120) || "download";
