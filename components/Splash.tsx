"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "./Logo";
import { GoogleG } from "./GoogleG";
import { NewsletterForm } from "./NewsletterForm";

type Chip = { label: string; href?: string; kind: "leader" | "word" };

// Background colors the page passes through as you scroll: amber → warm cream → pale sky.
const STOPS = [[245, 166, 35], [250, 214, 140], [246, 238, 222], [214, 228, 240]];
const mix = (p: number) => {
  const x = Math.min(STOPS.length - 1, Math.max(0, p * (STOPS.length - 1)));
  const i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i;
  return `rgb(${STOPS[i].map((c, k) => Math.round(c + (STOPS[i + 1][k] - c) * f)).join(",")})`;
};

// A small fixed pseudo-random sequence, so server and browser place the chips the same way.
const rand = (n: number) => { const s = Math.sin(n * 9301 + 49297) * 233280; return Math.round((s - Math.floor(s)) * 1000) / 1000; };
const r2 = (v: number) => v.toFixed(2);
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export function Splash({ signedIn, leaders, words, stats, googleEnabled, latest }: {
  signedIn: boolean; leaders: { name: string; href: string }[]; words: string[];
  latest: { href: string; title: string; speaker: string | null } | null;
  stats: { stories: number; leaders: number; words: number }; googleEnabled: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setFocused(true));
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      root.current?.style.setProperty("--bg", mix(max > 0 ? scrollY / max : 0));
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(id); removeEventListener("scroll", onScroll); };
  }, []);

  const chips: Chip[] = useMemo(() => {
    const out: Chip[] = [];
    for (let i = 0; i < Math.max(leaders.length, words.length); i++) {
      if (leaders[i]) out.push({ label: leaders[i].name, href: leaders[i].href, kind: "leader" });
      if (words[i]) out.push({ label: words[i], kind: "word" });
    }
    return out.slice(0, 24);
  }, [leaders, words]);

  const google = (next: string, extra = "") => googleEnabled && !signedIn && (
    <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className={`inline-flex items-center justify-center gap-2.5 rounded-full border-2 border-ink bg-white px-5 py-2.5 font-sans text-[15px] font-semibold text-ink transition hover:-translate-y-0.5 ${extra}`}>
      <GoogleG className="h-4 w-4" />Continue with Google
    </a>
  );

  return (
    <div ref={root} className="splash relative min-h-screen text-ink" style={{ background: "var(--bg, rgb(245,166,35))" }}>
      <style>{`
        .splash{transition:background-color .2s linear}
        .splash-dots{background-image:radial-gradient(rgba(10,10,10,.16) 1px,transparent 1.2px);background-size:22px 22px}
        @keyframes splash-drift{0%{transform:translate(0,0) rotate(var(--r))}50%{transform:translate(var(--dx),var(--dy)) rotate(calc(var(--r)*-1))}100%{transform:translate(0,0) rotate(var(--r))}}
        @keyframes splash-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
        @keyframes splash-caret{50%{opacity:0}}
        .splash-chip{animation:splash-drift var(--t) ease-in-out infinite}
        .splash-word{transition:letter-spacing 1.4s cubic-bezier(.2,.7,.2,1)}
        .splash-rise{animation:splash-in .9s cubic-bezier(.2,.7,.2,1) both}
        .splash-caret{animation:splash-caret 1s steps(1) infinite}
        @media (prefers-reduced-motion:reduce){.splash-chip,.splash-rise,.splash-caret{animation:none}.splash-word{transition:none}}
      `}</style>
      <div aria-hidden className="splash-dots pointer-events-none fixed inset-0" />

      {/* Slim bar, like the rest of the site but quieter. */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-4 sm:px-8">
        <Link href="/" aria-label="Home"><Logo size="sm" /></Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Link href="/today" className="hidden rounded-full px-3 py-1.5 text-[15px] font-medium hover:bg-ink/10 sm:block">Today</Link>
          <Link href="/explore" className="hidden rounded-full px-3 py-1.5 text-[15px] font-medium hover:bg-ink/10 sm:block">Explore</Link>
          {signedIn ? (
            <Link href="/today" className="rounded-full bg-ink px-4 py-2 text-[15px] font-semibold text-white hover:bg-accent">Read today</Link>
          ) : (
            <>
              <Link href="/signin" className="rounded-full px-3 py-1.5 text-[15px] font-medium hover:bg-ink/10">Sign in</Link>
              <Link href="/signin" className="rounded-full bg-ink px-4 py-2 text-[15px] font-semibold text-white hover:bg-accent">Join free</Link>
            </>
          )}
        </nav>
      </header>

      {/* 1 · The splash */}
      <section className="relative flex min-h-[100svh] items-center overflow-hidden px-4 pt-16 sm:px-8">
        {chips.map((c, i) => {
          // Keep the middle band clear for the wordmark and the buttons: chips drift above and below it.
          const x = 3 + rand(i + 1) * 88, y = i % 2 ? 10 + rand(i + 41) * 20 : 80 + rand(i + 41) * 12;
          const style = { left: `${r2(x)}%`, top: `${r2(y)}%`, "--r": `${r2((rand(i + 7) - 0.5) * 24)}deg`, "--dx": `${r2((rand(i + 3) - 0.5) * 60)}px`, "--dy": `${r2((rand(i + 5) - 0.5) * 50)}px`, "--t": `${r2(9 + rand(i + 9) * 9)}s`, animationDelay: `-${r2(rand(i + 11) * 9)}s` } as React.CSSProperties;
          const cls = "splash-chip absolute z-0 select-none whitespace-nowrap";
          return c.kind === "leader" ? (
            <Link key={i} href={c.href!} title={c.label} style={style}
              className={`${cls} flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-white/35 font-mono text-[11px] font-bold text-ink/70 backdrop-blur-sm transition hover:z-10 hover:scale-125 hover:bg-white hover:text-ink`}>
              {initials(c.label)}
            </Link>
          ) : (
            <span key={i} aria-hidden style={style} className={`${cls} rounded-full bg-white/30 px-2.5 py-1 font-serif text-[13px] italic text-ink/60`}>{c.label}</span>
          );
        })}

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-8 lg:grid-cols-[1.35fr_1fr] max-lg:justify-items-start">
          <h1 className="splash-word select-none font-display font-extrabold uppercase leading-[0.8] text-ink"
            style={{ fontSize: "clamp(4.5rem, 24vw, 17rem)", letterSpacing: focused ? "-0.02em" : "0.06em" } as React.CSSProperties}>
            Raleche
          </h1>
          <div className="splash-rise max-w-md" style={{ animationDelay: ".5s" }}>
            <p className="font-sans text-2xl font-medium leading-snug sm:text-[28px]">Learn from the people building tomorrow&apos;s tech.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#briefing" className="rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-accent">Get the free briefing</a>
              <Link href="/today" className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-5 py-2.5 text-[15px] font-semibold transition hover:-translate-y-0.5 hover:bg-ink hover:text-white">
                <span aria-hidden className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-accent" /></span>
                Today
              </Link>
              <Link href="/explore" className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-5 py-2.5 text-[15px] font-semibold transition hover:-translate-y-0.5 hover:bg-ink hover:text-white">
                <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
                Explore
              </Link>
            </div>
            {googleEnabled && !signedIn && (
              <p className="mt-3 flex items-center gap-2 text-sm text-ink/70">or {google("/today", "!px-3.5 !py-1.5 !text-[13px]")}</p>
            )}
            {/* The newest story, one tap away. */}
            {latest && (
              <Link href={latest.href} className="group mt-6 block max-w-md border-l-4 border-ink bg-white py-2 pl-3 pr-2 shadow-[4px_4px_0_#111] transition hover:-translate-y-0.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-accent">Latest story{latest.speaker ? ` · ${latest.speaker}` : ""}</span>
                <span className="mt-0.5 line-clamp-2 block font-serif text-[17px] leading-snug group-hover:underline">{latest.title} →</span>
              </Link>
            )}
          </div>
        </div>
        <a href="#why" aria-label="Scroll down" className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 animate-bounce text-ink/70">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
        </a>
      </section>

      {/* 2 · What it is */}
      <section id="why" className="relative flex min-h-[90svh] items-center justify-center px-4 text-center">
        <div className="max-w-3xl">
          <h2 className="font-sans text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">Long interviews with tech leaders, turned into a ten-minute read</h2>
          <p className="mx-auto mt-6 max-w-xl font-serif text-lg text-ink/75 sm:text-xl">
            Founders, CEOs and engineers explain how they build, hire and decide. Each interview comes with their best quotes, the books they recommend and the words they use, explained.
          </p>
        </div>
      </section>

      {/* 3 · Three things you get */}
      <section className="relative mx-auto grid min-h-[80svh] max-w-6xl content-center gap-10 px-4 sm:grid-cols-3 sm:px-8">
        {[
          ["Read the story", "Every interview as a story you can finish over coffee, in English, French, Spanish or Chinese.", "/blog"],
          ["Learn the words", "The terms leaders actually use, like evals, agentic and moat, each with a definition and the line they said it in.", "/vocabulary"],
          ["Test yourself", "A quiz after each story, a daily spin and quote games. Answer right and you earn tokens.", "/play"],
        ].map(([h, d, href]) => (
          <Link key={h} href={href} className="group">
            <h3 className="font-sans text-2xl font-semibold tracking-tight group-hover:underline">{h} →</h3>
            <p className="mt-3 font-serif text-lg leading-relaxed text-ink/70">{d}</p>
          </Link>
        ))}
      </section>

      {/* 4 · The ask */}
      <section id="briefing" className="relative flex min-h-[90svh] items-center justify-center px-4 text-center">
        <div className="w-full max-w-xl">
          <h2 className="font-sans text-5xl font-semibold tracking-tight sm:text-7xl">Stop learning alone<span className="splash-caret font-light">|</span></h2>
          <p className="mx-auto mt-5 max-w-md font-serif text-lg text-ink/70">The best interviews with tech leaders, summed up in a free email.</p>
          <div className="mx-auto mt-8 max-w-md text-left"><NewsletterForm source="welcome" /></div>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {google("/today")}
            <Link href="/today" className="rounded-full border-2 border-ink px-5 py-2.5 text-[15px] font-semibold hover:bg-ink hover:text-white">Read today&apos;s stories</Link>
          </div>
        </div>
      </section>

      {/* 5 · Close, on ink */}
      <footer className="relative flex min-h-[60svh] flex-col bg-[#111] items-center justify-center gap-8 px-4 text-center text-white">
        <p className="font-sans text-2xl font-medium sm:text-3xl">The people, the ideas and the words, all in one place.</p>
        <div className="flex flex-wrap justify-center gap-5 font-mono text-[11px] uppercase tracking-widest text-white/60">
          <Link href="/today" className="hover:text-terminal-amber">Today</Link>
          <Link href="/explore" className="hover:text-terminal-amber">Explore</Link>
          <Link href="/speakers" className="hover:text-terminal-amber">Leaders</Link>
          <Link href="/privacy" className="hover:text-terminal-amber">Privacy</Link>
          <Link href="/terms" className="hover:text-terminal-amber">Terms</Link>
        </div>
      </footer>
    </div>
  );
}
