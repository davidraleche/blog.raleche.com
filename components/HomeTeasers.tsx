"use client";
import Link from "next/link";
import { useState } from "react";
import { trackEvent } from "@/lib/track-client";
import { GoogleG } from "./GoogleG";

type L = Record<string, string>;
const card = "flex h-full flex-col border-[3px] border-ink bg-white p-5 shadow-[6px_6px_0_#111] sm:p-6";
const kicker = "font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-accent";

/** One quiz question from the newest story, answered on the homepage; then an invitation to sign in (or play the full quiz). */
export function QuizTeaser({ q, options, answer, slug, title, signedIn, labels }: { q: string; options: string[]; answer: number; slug: string; title: string; signedIn: boolean; labels: L }) {
  const [picked, setPicked] = useState<number | null>(null);
  const done = picked !== null;
  const right = picked === answer;
  const quizUrl = `/story/${slug}#quiz`;
  return (
    <div className={card}>
      <p className={kicker}>{labels.title}</p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-ink/50">{labels.from} <Link href={`/story/${slug}`} className="underline hover:text-accent">{title}</Link></p>
      <p className="mt-3 font-display text-2xl font-extrabold leading-tight">{q}</p>
      <div className="mt-4 grid gap-2">
        {options.map((o, i) => (
          <button key={i} type="button" disabled={done}
            onClick={() => { setPicked(i); trackEvent("click", `home quiz: ${i === answer ? "right" : "wrong"}`); }}
            className={`border-2 px-4 py-2.5 text-left font-serif text-base transition ${
              !done ? "border-ink/25 hover:border-ink hover:bg-terminal-amber/30" : i === answer ? "border-green-700 bg-green-50" : i === picked ? "border-accent bg-red-50" : "border-ink/10 text-ink/40"
            }`}>
            <span className="mr-2 font-mono text-xs font-bold">{String.fromCharCode(65 + i)}</span>{o}
          </button>
        ))}
      </div>
      {done && (
        <div className="mt-4 border-t-2 border-ink pt-4">
          <p className={`font-mono text-sm font-bold ${right ? "text-green-700" : "text-accent"}`}>{right ? labels.right : labels.wrong}</p>
          {signedIn ? (
            <Link href={quizUrl} className="btn-dark mt-3 inline-block">{labels.playFull} →</Link>
          ) : (
            <>
              <p className="mt-1 font-serif text-base text-ink/70">{labels.signInDek}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`/api/auth/google?next=${encodeURIComponent(quizUrl)}`} className="flex items-center justify-center gap-3 border-2 border-ink bg-white font-sans font-semibold text-ink transition hover:bg-ink/5 px-4 py-2 text-sm"><GoogleG className="h-4 w-4" />{labels.google}</a>
                <Link href={`/signin?next=${encodeURIComponent(quizUrl)}`} className="btn border-2 border-ink hover:bg-ink hover:text-white">{labels.email}</Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Today's quote: guess who said it among three names, then go to the story. */
export function QuoteGuess({ text, speaker, slug, choices, labels }: { text: string; speaker: string; slug: string; choices: string[]; labels: L }) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className={`${card} bg-ink text-white`} style={{ background: "#111" }}>
      <p className={`${kicker} !text-terminal-amber`}>{labels.title}</p>
      <blockquote className="mt-4 flex-1 font-serif text-2xl italic leading-snug sm:text-3xl">“{text}”</blockquote>
      {!picked ? (
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {choices.map((c) => (
            <button key={c} type="button" onClick={() => { setPicked(c); trackEvent("click", `home quote guess: ${c === speaker ? "right" : "wrong"}`); }}
              className="border-2 border-white/30 px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-widest hover:border-terminal-amber hover:text-terminal-amber">
              {c}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-5">
          <p className={`font-mono text-sm font-bold ${picked === speaker ? "text-terminal-up" : "text-terminal-amber"}`}>
            {picked === speaker ? labels.right : labels.wrong} {speaker}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/story/${slug}`} className="btn bg-terminal-amber text-ink hover:bg-white">{labels.read} →</Link>
            <Link href="/quotes" className="btn border-2 border-white/40 text-white hover:border-white">{labels.more}</Link>
          </div>
        </div>
      )}
    </div>
  );
}
