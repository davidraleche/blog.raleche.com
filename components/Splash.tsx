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

export type LatestStory = { href: string; title: string; dek: string; speaker: string | null; cover: string | null };

export function Splash({ signedIn, leaders, words, stats, googleEnabled, latest }: {
  signedIn: boolean; leaders: { name: string; href: string }[]; words: { label: string; href: string }[];
  stats: { stories: number; leaders: number; words: number }; googleEnabled: boolean; latest: LatestStory[];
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
      if (words[i]) out.push({ label: words[i].label, href: words[i].href, kind: "word" });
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
        /* Hover: grow (the "scale" property, so it works alongside the drift's transform), pause, lift. */
        a.splash-chip{cursor:pointer;transition:scale .2s cubic-bezier(.2,.7,.2,1),background-color .2s,box-shadow .2s,color .2s}
        a.splash-chip:hover,a.splash-chip:focus-visible{scale:1.3;z-index:20;animation-play-state:paused;background:#fff;color:#111;box-shadow:4px 4px 0 #111;outline:none}
        .splash-leader{left:var(--x);top:var(--y)}
        @media (max-width:639px){.splash-leader{left:var(--xm);top:var(--ym)}.splash-leader[data-m="0"]{display:none}}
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
          {signedIn ? (
            <Link href="/today" className="rounded-full bg-ink px-4 py-2 text-[15px] font-semibold text-white hover:bg-accent">Read today</Link>
          ) : (
            <Link href="/signin" className="rounded-full bg-ink px-4 py-2 text-[15px] font-semibold text-white hover:bg-accent">Join free</Link>
          )}
        </nav>
      </header>

      {/* 1 · The splash */}
      <section className="relative flex min-h-[100svh] items-center overflow-hidden px-4 pt-16 sm:px-8">
        {chips.map((c, i) => {
          // Keep the middle band clear for the wordmark and the buttons: chips drift above and below it.
          // Words drift at random above; leaders sit in two staggered rows below (four on phones), so full names never pile up.
          const k = chips.slice(0, i).filter((o) => o.kind === "leader").length, nL = chips.filter((o) => o.kind === "leader").length;
          const cols = Math.max(1, Math.ceil(nL / 2)), row = k % 2, col = k >> 1;
          const x = c.kind === "leader" ? 2 + col * (88 / cols) + row * (44 / cols) : 3 + rand(i + 1) * 88;
          const y = c.kind === "leader" ? (row ? 91 : 84) : 10 + rand(i + 41) * 20;
          const pos = c.kind === "leader"
            ? { "--x": `${r2(x)}%`, "--y": `${y}%`, "--xm": k % 2 ? "50%" : "4%", "--ym": k < 2 ? "78%" : "87%" }
            : { left: `${r2(x)}%`, top: `${r2(y)}%` };
          const style = { ...pos, "--r": `${r2((rand(i + 7) - 0.5) * (c.kind === "leader" ? 6 : 24))}deg`, "--dx": `${r2((rand(i + 3) - 0.5) * (c.kind === "leader" ? 14 : 60))}px`, "--dy": `${r2((rand(i + 5) - 0.5) * (c.kind === "leader" ? 10 : 50))}px`, "--t": `${r2(9 + rand(i + 9) * 9)}s`, animationDelay: `-${r2(rand(i + 11) * 9)}s` } as unknown as React.CSSProperties;
          const cls = "splash-chip absolute z-0 select-none whitespace-nowrap";
          return c.kind === "leader" ? (
            <Link key={i} href={c.href!} title={c.label} style={style} data-m={k < 4 ? "1" : "0"}
              className={`${cls} splash-leader flex items-center rounded-full border-2 border-white/80 bg-white/40 px-3 py-1 font-sans text-[13px] font-semibold text-ink/80 backdrop-blur-sm`}>
              {c.label}
            </Link>
          ) : (
            <Link key={i} href={c.href!} title={`What does “${c.label}” mean?`} style={style}
              className={`${cls} rounded-full bg-white/30 px-2.5 py-1 font-serif text-[13px] italic text-ink/70`}>{c.label}</Link>
          );
        })}

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-8 lg:grid-cols-[1.35fr_1fr] max-lg:justify-items-start">
          <div>
            <p className="splash-rise mb-4 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white/60 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.2em]" style={{ animationDelay: ".2s" }}>
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />The tech-leader news digest
            </p>
            <h1 className="splash-word select-none font-display font-extrabold uppercase leading-[0.86] text-ink"
              style={{ fontSize: "clamp(3.6rem, 11.5vw, 10rem)", letterSpacing: focused ? "-0.015em" : "0.05em" } as React.CSSProperties}>
              Don&apos;t get<br />left{" "}
              <span className="inline-block -rotate-2 bg-ink px-[0.12em] text-terminal-amber">behind.</span>
            </h1>
          </div>
          <div className="splash-rise max-w-md" style={{ animationDelay: ".5s" }}>
            <p className="font-sans text-2xl font-medium leading-snug sm:text-[28px]">Every big interview with tech leaders, collected and summed up so you can read it in five minutes.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/today" data-intro className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-base font-semibold text-white shadow-[4px_4px_0_#fff] transition hover:-translate-y-0.5 hover:bg-accent">
                <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
                Explore
              </Link>
            </div>
            {googleEnabled && !signedIn && (
              <p className="mt-3 flex items-center gap-2 text-sm text-ink/70">or {google("/today", "!px-3.5 !py-1.5 !text-[13px]")}</p>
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

      {/* 5 · The newest stories, and a big way into /today */}
      {latest.length > 0 && (
        <section id="latest" className="relative mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-8">
          <div className="mb-8 flex items-end justify-between gap-4">
            <h2 className="flex items-center gap-3 font-sans text-3xl font-semibold tracking-tight sm:text-5xl">
              <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" /><span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" /></span>
              Fresh stories
            </h2>
            <Link href="/today" className="hidden font-sans text-[15px] font-semibold hover:underline sm:block">See all →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {latest.map((p) => (
              <Link key={p.href} href={p.href} className="group flex flex-col overflow-hidden rounded-xl border-2 border-ink bg-white transition sm:rounded-2xl hover:-translate-y-1 hover:shadow-[6px_6px_0_0_#111]">
                <div className="aspect-[1200/630] overflow-hidden bg-ink/10">
                  {p.cover && <img src={p.cover} alt="" loading="lazy" width={1200} height={630} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />}
                </div>
                <div className="flex flex-1 flex-col p-3 sm:p-4">
                  {p.speaker && <p className="truncate font-mono text-[10px] uppercase tracking-widest text-ink/60 sm:text-[11px]">{p.speaker}</p>}
                  <h3 className="mt-1 line-clamp-3 font-sans text-[15px] font-semibold sm:text-lg leading-snug group-hover:underline">{p.title}</h3>
                  {p.dek && <p className="mt-2 line-clamp-2 hidden font-serif text-[15px] text-ink/70 sm:block">{p.dek}</p>}
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-12 flex flex-col items-center gap-3 text-center">
            <Link href="/today" className="group inline-flex items-center gap-3 rounded-full bg-ink px-8 py-4 font-sans text-lg font-semibold text-white shadow-[5px_5px_0_0_#d97706] transition hover:-translate-y-0.5 hover:bg-accent sm:text-xl">
              <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" /></span>
              Read today&apos;s stories
              <span className="transition group-hover:translate-x-1">→</span>
            </Link>
            <p className="font-serif text-[15px] text-ink/70">New interviews, a daily quiz and the quote game. Free.</p>
          </div>
        </section>
      )}

      {/* 6 · Close, on ink */}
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
