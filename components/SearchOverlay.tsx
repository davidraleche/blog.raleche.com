"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** A search button in the bar that opens a centered search panel (also with the "/" key), with trending topics under the box. */
export function SearchOverlay({ label, placeholder, trendingLabel, trending, exploreLabel }: { label: string; placeholder: string; trendingLabel: string; trending: { slug: string; name: string }[]; exploreLabel: string }) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const path = usePathname();

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if (e.key === "/" && !typing && !open) { e.preventDefault(); setOpen(true); }
      if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-search", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("open-search", onOpen); };
  }, [open]);
  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 30); }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={label}
        className="hidden items-center gap-2 rounded-full border border-ink/20 px-3 py-1.5 text-sm text-ink/50 transition hover:border-ink hover:text-ink md:flex lg:min-w-56">
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <span className="hidden lg:inline">{label}</span>
        <kbd className="ml-auto hidden rounded border border-ink/20 px-1.5 font-mono text-[10px] text-ink/50 lg:inline">/</kbd>
      </button>
      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-[70] flex items-start justify-center bg-ink/50 px-3 pt-[12vh] backdrop-blur-sm" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="w-full max-w-2xl rounded-2xl border-2 border-ink bg-white p-4 shadow-[6px_6px_0_#111] sm:p-5">
            <form role="search" className="flex items-center gap-3 border-b-2 border-ink pb-3"
              onSubmit={(e) => { e.preventDefault(); const q = input.current?.value.trim(); if (q) router.push(`/search?q=${encodeURIComponent(q)}`); }}>
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink/50" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input ref={input} name="q" type="search" enterKeyHint="search" aria-label={label} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent font-serif text-lg outline-none placeholder:text-ink/40 sm:text-xl" />
              <button type="button" onClick={() => setOpen(false)} className="rounded border border-ink/20 px-1.5 font-mono text-[10px] text-ink/50 hover:text-ink">esc</button>
            </form>
            {trending.length > 0 && (
              <div className="mt-4">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ink/45">{trendingLabel}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {trending.map((t) => (
                    <Link key={t.slug} href={`/tag/${t.slug}`} className="rounded-full border border-ink/20 px-3 py-1 font-mono text-[11px] uppercase tracking-widest hover:border-ink hover:bg-ink hover:text-white">{t.name}</Link>
                  ))}
                  <Link href="/explore" className="rounded-full bg-terminal-amber px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-widest hover:bg-ink hover:text-terminal-amber">{exploreLabel} →</Link>
                </div>
              </div>
            )}
          </div>
        </div>,
        // Rendered on <body>: the header's blur would otherwise trap a fixed overlay inside the header.
        document.body,
      )}
    </>
  );
}
