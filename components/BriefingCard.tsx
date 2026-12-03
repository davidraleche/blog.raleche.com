import { NewsletterForm } from "./NewsletterForm";

/** The "Get the briefing" sign-up: a little preview of the email you'll get (today's lead story), then a one-field form. */
export function BriefingCard({ story, labels }: {
  story: { title: string; dek?: string | null } | null;
  labels: { kicker: string; from: string; fine: string; today: string };
}) {
  return (
    <div className="mt-7 max-w-xl rounded-2xl border-2 border-ink bg-white p-4 shadow-[6px_6px_0_#111] sm:p-5">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-terminal-amber">
          <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></svg>
        </span>
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em]">{labels.kicker}</p>
      </div>
      {story && (
        <div aria-hidden className="relative mt-4">
          {/* two faint "earlier" emails behind, for depth */}
          <div className="absolute inset-x-4 -bottom-2 h-full rounded-xl border border-ink/10 bg-ink/[0.03]" />
          <div className="absolute inset-x-2 -bottom-1 h-full rounded-xl border border-ink/15 bg-white" />
          <div className="relative flex gap-3 rounded-xl border border-ink/20 bg-[#fffaf0] p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink font-mono text-sm font-bold text-terminal-amber">R</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-sans text-[13px] font-semibold">{labels.from}</p>
                <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-ink/50">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />{labels.today}
                </span>
              </div>
              <p className="truncate font-sans text-[15px] font-semibold leading-snug">{story.title}</p>
              {story.dek && <p className="line-clamp-1 font-serif text-[13px] text-ink/60">{story.dek}</p>}
            </div>
          </div>
        </div>
      )}
      <div className="mt-5"><NewsletterForm pill source="home-hero" /></div>
      <p className="mt-2.5 pl-4 font-mono text-[10px] uppercase tracking-widest text-ink/50">{labels.fine}</p>
    </div>
  );
}
