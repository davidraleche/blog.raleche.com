"use client";
import { useEffect, useRef, useState } from "react";
import { NewsletterForm, NL_SUBSCRIBED_KEY } from "./NewsletterForm";
import { useT } from "./I18nProvider";

/** Seconds of time on the page (tab visible) at which the pop-up opens. */
const SHOW_AT = [30, 90, 240];

function knownSubscriber() {
  try {
    return localStorage.getItem(NL_SUBSCRIBED_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Newsletter signup pop-up for story pages: opens after 30 s, 1 min 30 s and 4 min on the page
 * (only time while the tab is visible counts). Never shown to subscribers or to someone who just signed up.
 */
export function NewsletterPopup({ source, subscribed = false }: { source: string; subscribed?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Count time on the page and open at each mark.
  useEffect(() => {
    if (subscribed) {
      try { localStorage.setItem(NL_SUBSCRIBED_KEY, "1"); } catch {}
      return;
    }
    if (knownSubscriber()) return;
    let seconds = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      seconds += 1;
      if (seconds > SHOW_AT[SHOW_AT.length - 1]) return window.clearInterval(id);
      if (!SHOW_AT.includes(seconds) || knownSubscriber()) return;
      // Don't stack on top of another open dialog (prize wheel, top-up, share video…).
      if (document.querySelector('[aria-modal="true"]')) return;
      setOpen(true);
    }, 1000);
    return () => window.clearInterval(id);
  }, [subscribed]);

  // Escape closes; focus the email field when it opens.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // If another dialog opened on top (e.g. the daily quote wheel), Escape belongs to it.
      const overlay = boxRef.current?.parentElement;
      if ([...document.querySelectorAll('[aria-modal="true"]')].some((d) => d !== overlay)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const input = boxRef.current?.querySelector<HTMLInputElement>("input[type=email]");
    // On touch screens, focusing would pop the keyboard over the pop-up before the reader has seen it.
    if (input && window.matchMedia("(hover: hover)").matches) input.focus({ preventScroll: true });
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // After a signup, show the confirmation briefly, then close for good.
  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setOpen(false), 2500);
    return () => window.clearTimeout(id);
  }, [done]);

  if (!open) return null;
  return (
    <div
      role="dialog" aria-modal="true" aria-labelledby="nl-popup-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/60 p-3 sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <div ref={boxRef} className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto border-[3px] border-ink bg-white px-5 pb-6 pt-7 shadow-[6px_6px_0_#f5a623] sm:px-8">
        <button
          type="button" onClick={() => setOpen(false)} aria-label={t("close")}
          className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center font-mono text-2xl leading-none text-ink/60 hover:text-accent"
        >
          ×
        </button>
        <p id="nl-popup-title" className="pr-8 font-display text-2xl font-extrabold uppercase tracking-tight sm:text-3xl">✉ {t("getTheBriefing")}</p>
        <p className="mb-4 mt-1 font-serif text-lg text-ink/75">{t("briefingInbox")}</p>
        <NewsletterForm source={source} onSuccess={() => setDone(true)} />
      </div>
    </div>
  );
}
