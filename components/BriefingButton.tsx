"use client";
import { useEffect, useRef, useState } from "react";
import { NewsletterForm } from "./NewsletterForm";

/** "Get the briefing" button at the end of the menu: opens a small newsletter signup panel. */
export function BriefingButton({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const hide = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", hide); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-1.5 whitespace-nowrap border-2 border-ink bg-terminal-amber px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.15em] hover:bg-ink hover:text-white">
        <span aria-hidden>✉</span><span className="hidden sm:inline">{label}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] border-[3px] border-ink bg-white p-4 text-left shadow-[6px_6px_0_#f5a623]">
          <p className="font-display text-xl font-extrabold uppercase">{label}</p>
          <p className="mb-3 mt-1 font-serif text-base text-ink/75">{text}</p>
          <NewsletterForm source="header" compact />
        </div>
      )}
    </div>
  );
}
