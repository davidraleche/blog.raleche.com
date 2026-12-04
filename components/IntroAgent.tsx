"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { INTRO_OPTIONS } from "@/lib/intro-options";

const DELAY_MS = 3500; // opens on its own after this, if the visitor hasn't clicked Explore
const DONE_KEY = "intro-done"; // set once the visitor answers or closes the guide, so it doesn't open on its own again
const NAME_KEY = "intro-name"; // the name they gave, so a returning visitor isn't asked twice

type Msg = { from: "bot" | "me"; text: string };

/** The homepage welcome guide: a chat-style pop-up that asks the visitor's name, then what they're after, and takes them there. */
export function IntroAgent({ home = true }: { home?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [step, setStep] = useState<"name" | "pick" | "going">("name");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [, setKnownName] = useState<string | null>(null); // re-render the launcher once the saved name arrives
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const fallback = useRef<string | null>(null); // where Explore was going (null when the timer opened it); closing continues there

  // The guide "types" each line before it appears.
  const say = (text: string, ms = 900) => new Promise<void>((done) => {
    setTyping(true);
    setTimeout(() => { setTyping(false); setMsgs((m) => [...m, { from: "bot", text }]); done(); }, ms);
  });

  const known = useRef<string | null>(null); // the name this visitor already gave, if any
  const run = useRef(0); // bumps on each opening, so a closed conversation stops typing

  // Opens on every Explore click (any link marked data-intro) and from the "Ask the guide" button; on its own after 3.5s only the first time.
  // A visitor who already gave their name is greeted by it and goes straight to the choices.
  const start = async (href: string | null) => {
    const id = ++run.current;
    fallback.current = href;
    started.current = true;
    setMsgs([]); setStep("name"); setName(""); setBusy(false); setOpen(true);
    if (known.current) {
      await say(`Welcome back, ${known.current.split(" ")[0]} 👋`, 600);
      if (id !== run.current) return;
      await say("What are you looking for today?", 800);
      if (id === run.current) setStep("pick");
      return;
    }
    await say("Hi there 👋 I'm your Tech guide.", 700);
    if (id !== run.current) return;
    await say("Before you dive in: what's your name?", 1000);
    setTimeout(() => input.current?.focus(), 50);
  };
  const startRef = useRef(start);
  startRef.current = start;

  useEffect(() => {
    try { known.current = localStorage.getItem(NAME_KEY); } catch {}
    if (!known.current) fetch("/api/intro").then((r) => r.json()).then((d) => { if (d?.name) { known.current = d.name; setKnownName(d.name); try { localStorage.setItem(NAME_KEY, d.name); } catch {} } }).catch(() => {});
    const done = () => { try { return !!localStorage.getItem(DONE_KEY); } catch { return true; } };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[data-intro]") as HTMLAnchorElement | null;
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      startRef.current(a.getAttribute("href") || "/today");
    };
    // Only the homepage opens it on its own; elsewhere it waits for an Explore click.
    const t = home ? setTimeout(() => { if (!done() && !started.current) startRef.current(null); }, DELAY_MS) : undefined;
    document.addEventListener("click", onClick, true);
    return () => { clearTimeout(t); document.removeEventListener("click", onClick, true); };
  }, [home]);

  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }); }, [msgs, typing, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const close = () => {
    try { localStorage.setItem(DONE_KEY, "closed"); } catch {}
    run.current++;
    setTyping(false);
    setOpen(false);
    if (step !== "going" && fallback.current) router.push(fallback.current);
  };

  const post = (body: object) => fetch("/api/intro", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => null);

  const sendName = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    setMsgs((m) => [...m, { from: "me", text: n }]);
    setName("");
    const res = await post({ name: n });
    known.current = res?.name || n;
    try { localStorage.setItem(NAME_KEY, known.current!); } catch {}
    const first = known.current!.split(" ")[0];
    await say(`Nice to meet you, ${first}!`, 700);
    await say("What are you looking for today?", 900);
    setStep("pick");
    setBusy(false);
  };

  const pick = async (key: string) => {
    const o = INTRO_OPTIONS.find((x) => x.key === key)!;
    setStep("going");
    setMsgs((m) => [...m, { from: "me", text: o.label }]);
    try { localStorage.setItem(DONE_KEY, key); } catch {}
    const res = await post({ interest: key });
    await say(`Great choice. Taking you there now →`, 800);
    setTimeout(() => router.push(res?.href || o.href), 500);
  };

  if (!open) return !home ? null : (
    <button onClick={() => start(null)} data-no-track aria-label="Ask the Tech guide"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border-2 border-ink bg-terminal-amber py-2 pl-2 pr-4 font-sans text-[14px] font-semibold text-ink shadow-[3px_3px_0_#111] transition hover:-translate-y-0.5 hover:bg-white sm:bottom-6 sm:right-6">
      <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-ink font-display text-sm font-extrabold text-terminal-amber">
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg><span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-terminal-amber bg-green-400" />
      </span>
      {known.current ? `Hi ${known.current.split(" ")[0]}, where to?` : "Ask the Tech guide"}
    </button>
  );
  return (
    <div className="intro-fade fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-4" onClick={(e) => e.target === e.currentTarget && close()} data-no-track>
      <style>{`
        .intro-fade{animation:intro-fade .25s ease-out}
        .intro-pop{animation:intro-pop .4s cubic-bezier(.2,.9,.3,1.2)}
        .intro-msg{animation:intro-msg .3s ease-out both}
        @keyframes intro-fade{from{opacity:0}}
        @keyframes intro-pop{from{opacity:0;transform:translateY(24px) scale(.96)}}
        @keyframes intro-msg{from{opacity:0;transform:translateY(8px)}}
        .intro-dot{animation:intro-dot 1s infinite ease-in-out}
        @keyframes intro-dot{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}
        @media (prefers-reduced-motion:reduce){.intro-fade,.intro-pop,.intro-msg,.intro-dot{animation:none}}
      `}</style>
      <div role="dialog" aria-modal="true" aria-label="Tech guide" className="intro-pop w-full max-w-md overflow-hidden rounded-t-3xl border-[3px] border-ink bg-[#fffaf0] shadow-[8px_8px_0_#111] sm:rounded-3xl">
        {/* Header: the guide */}
        <div className="flex items-center gap-3 border-b-2 border-ink bg-ink px-4 py-3 text-white">
          <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-terminal-amber font-display text-lg font-extrabold text-ink">
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg><span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-ink bg-green-400" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-sans text-[15px] font-semibold">Tech guide</p>
            <p className="font-mono text-[10px] uppercase tracking-widest text-white/60">{typing ? "typing…" : "online"}</p>
          </div>
          <button onClick={close} aria-label="Close" className="rounded-full p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        {/* Conversation */}
        <div ref={log} className="max-h-[52svh] space-y-2.5 overflow-y-auto px-4 py-4">
          {msgs.map((m, i) => (
            <div key={i} className={`intro-msg flex ${m.from === "me" ? "justify-end" : "justify-start"}`}>
              <p className={`max-w-[85%] rounded-2xl px-4 py-2.5 font-sans text-[15px] leading-snug ${m.from === "me" ? "rounded-br-md bg-ink text-white" : "rounded-bl-md border-2 border-ink bg-white text-ink"}`}>{m.text}</p>
            </div>
          ))}
          {typing && (
            <div className="intro-msg flex">
              <span className="flex gap-1 rounded-2xl rounded-bl-md border-2 border-ink bg-white px-4 py-3.5">
                {[0, 1, 2].map((d) => <span key={d} className="intro-dot h-1.5 w-1.5 rounded-full bg-ink" style={{ animationDelay: `${d * 0.15}s` }} />)}
              </span>
            </div>
          )}
          {step === "pick" && (
            <div className="intro-msg grid grid-cols-2 gap-2 pt-1">
              {INTRO_OPTIONS.map((o) => (
                <button key={o.key} onClick={() => pick(o.key)}
                  className="group rounded-xl border-2 border-ink bg-white p-3 text-left transition hover:-translate-y-0.5 hover:bg-terminal-amber hover:shadow-[3px_3px_0_#111]">
                  <span className="block font-sans text-[14px] font-semibold leading-tight">{o.label} <span aria-hidden className="inline-block transition group-hover:translate-x-0.5">→</span></span>
                  <span className="mt-1 block font-serif text-[12px] leading-snug text-ink/60">{o.dek}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Reply box (name step only) */}
        {step === "name" && msgs.length >= 2 && (
          <form onSubmit={sendName} className="flex items-center gap-2 border-t-2 border-ink bg-white p-3">
            <input ref={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" placeholder="Your first name"
              aria-label="Your first name" className="min-w-0 flex-1 rounded-full border-2 border-ink/20 bg-[#fffaf0] px-4 py-2.5 font-sans text-base outline-none focus:border-ink" />
            <button disabled={!name.trim() || busy} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-terminal-amber transition hover:bg-accent hover:text-white disabled:opacity-40">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </form>
        )}
        {step === "name" && msgs.length >= 2 && (
          <button onClick={close} className="w-full bg-white pb-3 font-mono text-[10px] uppercase tracking-widest text-ink/40 hover:text-ink">Maybe later</button>
        )}
      </div>
    </div>
  );
}
