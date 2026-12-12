"use client";
import { useEffect, useRef, useState } from "react";

declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void }; __tsLoad?: Promise<void> } }

function load(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  window.__tsLoad ??= new Promise<void>((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.defer = true;
    s.onload = () => res(); s.onerror = () => { window.__tsLoad = undefined; rej(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return window.__tsLoad;
}

/** Explicit Turnstile widget. Renders a hidden `cf-turnstile-response` input inside the form and reports readiness.
 *  Bump `resetKey` after each submission: tokens are single-use. */
export default function Turnstile({ siteKey, resetKey = 0, onReady, lang }: { siteKey: string; resetKey?: number; onReady?: (ok: boolean) => void; lang?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | undefined>(undefined);
  const [token, setToken] = useState("");
  const [failed, setFailed] = useState(false);
  const ready = useRef(onReady); ready.current = onReady;

  useEffect(() => {
    let dead = false;
    load().then(() => {
      if (dead || !box.current || !window.turnstile) return;
      id.current = window.turnstile.render(box.current, {
        sitekey: siteKey, theme: "light", language: lang ?? "auto", "response-field": false, // we render our own hidden input (single source of truth)
        callback: (t: string) => { setToken(t); setFailed(false); ready.current?.(true); },
        "expired-callback": () => { setToken(""); ready.current?.(false); },
        "error-callback": () => { setToken(""); setFailed(true); ready.current?.(false); },
      });
    }).catch(() => { if (!dead) { setFailed(true); ready.current?.(false); } });
    return () => { dead = true; if (id.current && window.turnstile) window.turnstile.remove(id.current); };
  }, [siteKey, lang]);

  useEffect(() => { if (resetKey > 0 && id.current && window.turnstile) { setToken(""); ready.current?.(false); window.turnstile.reset(id.current); } }, [resetKey]);

  return (<><div ref={box} className="min-h-[65px]" data-failed={failed || undefined} /><input type="hidden" name="cf-turnstile-response" value={token} readOnly /></>);
}
