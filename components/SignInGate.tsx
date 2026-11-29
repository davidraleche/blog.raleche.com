import Link from "next/link";
import type { ReactNode } from "react";
import { GoogleG } from "./GoogleG";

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
            <a href={`/api/auth/google?next=${back}`} className="flex items-center justify-center gap-3 border-2 border-ink bg-white font-sans font-semibold text-ink transition hover:bg-ink/5 py-3">
              <GoogleG />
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
          {googleEnabled && <a href={`/api/auth/google?next=${back}`} className="flex items-center justify-center gap-3 border-2 border-ink bg-white font-sans font-semibold text-ink transition hover:bg-ink/5 flex-1 py-2 text-sm"><GoogleG className="h-4 w-4" />{labels.google}</a>}
          <Link href={`/signin?next=${back}`} className="flex-1 border-2 border-ink py-2 font-mono text-[11px] font-bold uppercase tracking-widest hover:bg-terminal-amber">{labels.email}</Link>
        </div>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-ink/50">{labels.note}</p>
      </div>
    </div>
  );
}
