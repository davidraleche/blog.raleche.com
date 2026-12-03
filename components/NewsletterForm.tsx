"use client";
import { useActionState, useEffect } from "react";
import { subscribeNewsletter } from "@/app/actions/newsletter";
import { useT } from "./I18nProvider";
import { BotTrap } from "./BotTrap";

/** Set in the browser once this visitor subscribes, so the newsletter pop-up stops asking. */
export const NL_SUBSCRIBED_KEY = "nl-subscribed";

export function NewsletterForm({ dark = false, source = "site", compact = false, pill = false, onSuccess }: { dark?: boolean; source?: string; compact?: boolean; pill?: boolean; onSuccess?: () => void }) {
  const t = useT();
  const [state, action, pending] = useActionState(subscribeNewsletter, null);
  const ok = !!state?.ok;
  useEffect(() => {
    if (!ok) return;
    try { localStorage.setItem(NL_SUBSCRIBED_KEY, "1"); } catch {}
    onSuccess?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok]);
  if (state?.ok) return pill
    ? <p className={`flex items-center gap-3 rounded-full border-2 px-4 py-3 font-sans text-[15px] font-semibold ${dark ? "border-terminal-up/60 text-terminal-up" : "border-green-700 bg-green-50 text-green-800"}`}><span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-600 text-xs text-white">✓</span>{state.message}</p>
    : <p className={`font-mono text-sm ${dark ? "text-terminal-up" : "text-green-700"}`}>✓ {state.message}</p>;
  if (pill) return (
    <form action={action}>
      <input type="hidden" name="source" value={source} />
      <BotTrap />
      <div className={`group flex items-center gap-2 rounded-full border-2 p-1.5 pl-4 transition focus-within:shadow-[0_0_0_4px_rgba(245,158,11,0.35)] ${dark ? "border-white/30 bg-white/5 focus-within:border-white" : "border-ink bg-white"}`}>
        <svg aria-hidden viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 ${dark ? "text-white/50" : "text-ink/40"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></svg>
        <input
          name="email" type="email" required placeholder={t("yourEmail")} aria-label={t("emailAddress")}
          className={`min-w-0 flex-1 bg-transparent py-2 text-base outline-none ${dark ? "text-white placeholder:text-white/40" : "text-ink placeholder:text-ink/40"}`}
        />
        <button disabled={pending} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-5 py-2.5 font-sans text-[15px] font-semibold transition hover:-translate-y-px disabled:opacity-60 ${dark ? "bg-terminal-amber text-ink hover:bg-white" : "bg-ink text-white hover:bg-accent"}`}>
          {pending ? "…" : t("signUp")}<span aria-hidden>→</span>
        </button>
      </div>
      {state?.error && <p className="mt-2 pl-4 text-sm text-accent">{state.error}</p>}
    </form>
  );
  return (
    <form action={action} className={`relative flex gap-2 ${compact ? "flex-row" : "flex-col sm:flex-row"}`}>
      <input type="hidden" name="source" value={source} />
      <BotTrap />
      <input
        name="email" type="email" required placeholder={t("yourEmail")} aria-label={t("emailAddress")}
        className={`min-w-0 flex-1 outline-none ${compact ? "!px-3 !py-1.5 text-sm" : "px-4 py-3 text-base"} ${dark ? "border border-white/30 bg-transparent text-white placeholder:text-white/40 focus:border-white" : "input"}`}
      />
      <button disabled={pending} className={`${dark ? "btn bg-accent text-white hover:bg-white hover:text-ink" : "btn-dark"} ${compact ? "!px-3 !py-1.5 !text-[10px]" : ""}`}>
        {pending ? "…" : t("signUp")}
      </button>
      {state?.error && <p className="text-sm text-accent sm:basis-full">{state.error}</p>}
    </form>
  );
}
