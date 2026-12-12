"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";
import type { Dict } from "@/lib/i18n";

type L = { label: string; href: string; external?: boolean };
type Msg = { from: "bot" | "me"; text: string; links?: L[] };
type Intent = "order" | "book" | "info";
const SPEECH_LANG: Record<string, string> = { en: "en-US", fr: "fr-FR", ar: "ar-SA" };

/** Minimal, safe formatter: paragraphs, "- " lists and **bold** (no HTML is ever injected). */
function Text({ text }: { text: string }) {
  const inline = (s: string, k: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => p.startsWith("**") ? <strong key={k + i}>{p.slice(2, -2)}</strong> : p);
  return (
    <div className="space-y-2">
      {text.split(/\n{2,}/).map((b, i) => {
        const lines = b.split("\n");
        return lines.every((l) => l.startsWith("- "))
          ? <ul key={i} className="list-disc space-y-1 ps-5">{lines.map((l, j) => <li key={j}>{inline(l.slice(2), `l${i}${j}`)}</li>)}</ul>
          : <p key={i}>{inline(lines.join(" "), `p${i}`)}</p>;
      })}
    </div>
  );
}

/** Working site assistant. Sized 1.7× the original illustration (224px → 380px wide). */
export default function Assistant({ t, locale, className = "" }: { t: Dict["mock"]; locale: string; className?: string }) {
  // Floating widget. Server render = collapsed launcher (no hydration mismatch); after mount we restore the visitor's choice
  // (expanded on desktop by default, collapsed on small screens). The choice is remembered across pages.
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "bot", text: t.hello }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const rec = useRef<any>(null);
  const focusOnOpen = useRef(false);

  useEffect(() => {
    setCanSpeak(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition));
    let saved: string | null = null; try { saved = localStorage.getItem("sm_assistant"); } catch { /* storage blocked */ }
    setOpen(saved ? saved === "open" : window.matchMedia("(min-width: 768px)").matches);
    setReady(true);
  }, []);
  useEffect(() => { if (open && focusOnOpen.current) { focusOnOpen.current = false; input.current?.focus({ preventScroll: true }); } }, [open]);
  function setState(v: boolean) { setOpen(v); try { localStorage.setItem("sm_assistant", v ? "open" : "min"); } catch { /* storage blocked */ } }
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);

  async function ask(q: string, intent?: Intent) {
    const question = q.trim();
    if ((!question && !intent) || busy) return;
    setMsgs((m) => [...m, { from: "me", text: question }]);
    setText(""); setBusy(true);
    try {
      const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 15000);
      const r = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: question, locale, intent }), signal: ctrl.signal });
      clearTimeout(to);
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json() as { answer: string; links: L[] };
      setMsgs((m) => [...m, { from: "bot", text: j.answer, links: j.links }]);
    } catch {
      setMsgs((m) => [...m, { from: "bot", text: t.assistantError }]);
    } finally { setBusy(false); input.current?.focus({ preventScroll: true }); }
  }

  function toggleMic() {
    if (listening) { rec.current?.stop(); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR(); rec.current = r;
    r.lang = SPEECH_LANG[locale] ?? "en-US"; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = (e: any) => { const v = e.results?.[0]?.[0]?.transcript; if (v) ask(String(v)); };
    r.onend = () => setListening(false); r.onerror = () => setListening(false);
    setListening(true); try { r.start(); } catch { setListening(false); }
  }

  const quick: [string, string, Intent][] = [[t.orderNow, "cart", "order"], [t.bookService, "calendar", "book"], [t.getInfo, "chat", "info"]];
  const fresh = msgs.length === 1;

  const dock = "fixed bottom-4 end-4 z-40 print:hidden sm:bottom-6 sm:end-6";
  if (!open) {
    return (
      <div className={dock} style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <button type="button" onClick={() => { focusOnOpen.current = true; setState(true); }} aria-label={t.openAssistant} title={t.openAssistant} aria-expanded="false"
          className={`grid h-16 w-16 place-items-center rounded-full bg-brand text-white shadow-2xl ring-4 ring-white/30 transition duration-300 hover:scale-105 hover:bg-brand-600 ${ready ? "opacity-100" : "opacity-0"}`}>
          <Icon name="bot" className="h-8 w-8" />
        </button>
      </div>
    );
  }

  return (
    <div className={dock} style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
    <section aria-label={t.assistant} onKeyDown={(e) => { if (e.key === "Escape") setState(false); }}
      className={`flex h-[min(440px,calc(100dvh-7rem))] w-[380px] max-w-[calc(100vw-2rem)] flex-col rounded-3xl bg-white text-navy shadow-2xl ring-1 ring-slate-900/10 ${className}`}>
      <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <span className="flex items-center gap-2.5 text-[15px] font-semibold">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-white"><Icon name="bot" className="h-[18px] w-[18px]" /></span>{t.assistant}
        </span>
        <button type="button" onClick={() => setState(false)} aria-label={t.closeAssistant} title={t.closeAssistant} aria-expanded="true" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-navy">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
      </header>

      <div ref={box} className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-[14px] leading-[1.55]" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`flex flex-col gap-2 ${m.from === "me" ? "items-end" : "items-start"}`}>
            <div dir="auto" data-from={m.from} className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${m.from === "me" ? "bg-brand text-white" : "bg-brand-50"}`}>{m.from === "me" ? m.text : <Text text={m.text} />}</div>
            {m.links && m.links.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {m.links.map((l) => l.external
                  ? <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 px-3 py-1.5 text-[12.5px] font-medium text-brand transition hover:bg-brand-50">{l.label}<Icon name="external" className="h-3.5 w-3.5" /></a>
                  : <Link key={l.href} href={l.href} className="inline-flex items-center rounded-full border border-brand/30 px-3 py-1.5 text-[12.5px] font-medium text-brand transition hover:bg-brand-50">{l.label}</Link>)}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="flex items-start"><div className="rounded-2xl bg-brand-50 px-3.5 py-2.5 text-slate-500" aria-label={t.typing}><span className="inline-flex gap-1"><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" /><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:120ms]" /><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:240ms]" /></span></div></div>}
        {fresh && (
          <div className="space-y-2 pt-1">
            {quick.map(([label, icon, intent]) => (
              <button key={intent} type="button" onClick={() => ask(label, intent)} disabled={busy}
                className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-start text-[13.5px] font-medium text-brand transition hover:border-brand/40 hover:bg-brand-50 disabled:opacity-60">
                <Icon name={icon} className="h-[18px] w-[18px]" />{label}
              </button>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="border-t border-slate-100 px-3 pb-2 pt-3">
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 focus-within:border-brand">
          <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} dir="auto" placeholder={listening ? t.listening : t.typeMessage} aria-label={t.typeMessage}
            className="min-w-0 flex-1 bg-transparent py-1.5 text-[14px] text-navy outline-none placeholder:text-slate-400" />
          {canSpeak && (
            <button type="button" onClick={toggleMic} aria-label={t.mic} title={t.mic} aria-pressed={listening}
              className={`grid h-8 w-8 place-items-center rounded-full transition ${listening ? "animate-pulse bg-rose-100 text-rose-600" : "text-brand hover:bg-brand-50"}`}><Icon name="mic" className="h-[18px] w-[18px]" /></button>
          )}
          <button type="submit" disabled={busy || !text.trim()} aria-label={t.send} title={t.send}
            className="grid h-8 w-8 place-items-center rounded-full bg-brand text-white transition hover:bg-brand-600 disabled:opacity-40"><Icon name="arrow" className="h-4 w-4 rtl:rotate-180" /></button>
        </div>
        <p className="mt-1.5 px-1 text-center text-[11px] text-slate-400">{t.assistantNote}</p>
      </form>
    </section>
    </div>
  );
}
