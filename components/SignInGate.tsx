import Link from "next/link";
import type { ReactNode } from "react";

export type GateLabels = { kicker: string; title: string; text: string; google: string; email: string; note: string; perks: string };

/**
 * The free sign-in wall: a blurred preview of what comes next, under a card that says reading is free and only needs a sign-in.
 * Google goes straight to its sign-in; email/phone go to /signin. Both come back to `next`.
 */
export function SignInGate({ next, labels, preview, googleEnabled = true }: { next: string; labels: GateLabels; preview: ReactNode; googleEnabled?: boolean }) {
  const back = encodeURIComponent(next);
  return (
    <section className="signin-gate relative mt-2" aria-label={labels.title}>
      <div aria-hidden className="pointer-events-none max-h-80 select-none overflow-hidden blur-[5px] [mask-image:linear-gradient(to_bottom,black_30%,transparent)]">
        {preview}
      </div>
      <div className="relative z-10 -mt-48 border-[3px] border-ink bg-white px-6 py-8 text-center shadow-[8px_8px_0_#f5a623] sm:px-10">
        <p className="inline-block bg-terminal-amber px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.2em]">{labels.kicker}</p>
        <h2 className="hed mt-4 text-4xl sm:text-5xl">{labels.title}</h2>
        <p className="mx-auto mt-3 max-w-xl font-serif text-lg text-ink/75">{labels.text}</p>
        <div className="mx-auto mt-6 flex max-w-md flex-col gap-3">
          {googleEnabled && (
            <a href={`/api/auth/google?next=${back}`} className="flex items-center justify-center gap-3 border-2 border-ink bg-ink py-3 font-sans font-semibold text-white transition hover:bg-white hover:text-ink">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden className="rounded-full bg-white p-px"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              {labels.google}
            </a>
          )}
          <Link href={`/signin?next=${back}`} className="border-2 border-ink py-3 font-mono text-xs font-bold uppercase tracking-widest hover:bg-terminal-amber">{labels.email}</Link>
        </div>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-widest text-ink/55">{labels.note}</p>
        <p className="mx-auto mt-5 max-w-xl border-t border-ink/15 pt-4 font-mono text-[11px] uppercase tracking-[0.15em] text-ink/70">{labels.perks}</p>
      </div>
    </section>
  );
}

/** Smaller wall for a box inside a story (its books, its vocabulary): a blurred peek at what's hidden and two sign-in buttons. */
export function CompactGate({ next, title, labels, preview, googleEnabled = true }: { next: string; title: string; labels: Pick<GateLabels, "kicker" | "google" | "email" | "note">; preview: ReactNode; googleEnabled?: boolean }) {
  const back = encodeURIComponent(next);
  return (
    <div className="signin-gate relative border-t border-ink/10">
      <div aria-hidden className="pointer-events-none max-h-32 select-none overflow-hidden px-5 pt-3 blur-[4px] [mask-image:linear-gradient(to_bottom,black_20%,transparent)]">{preview}</div>
      <div className="relative -mt-16 bg-white/95 px-5 pb-5 pt-2 text-center">
        <p className="inline-block bg-terminal-amber px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em]">{labels.kicker}</p>
        <p className="mt-2 font-display text-xl font-extrabold leading-tight">{title}</p>
        <div className="mx-auto mt-3 flex max-w-sm flex-col gap-2 sm:flex-row">
          {googleEnabled && <a href={`/api/auth/google?next=${back}`} className="flex-1 border-2 border-ink bg-ink py-2 font-sans text-sm font-semibold text-white hover:bg-white hover:text-ink">{labels.google}</a>}
          <Link href={`/signin?next=${back}`} className="flex-1 border-2 border-ink py-2 font-mono text-[11px] font-bold uppercase tracking-widest hover:bg-terminal-amber">{labels.email}</Link>
        </div>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-ink/50">{labels.note}</p>
      </div>
    </div>
  );
}
