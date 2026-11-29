"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** The big, centered search bar under the masthead (Google-style), with trending topics below. Hidden on /search, which has its own. */
export function HeaderSearch({ placeholder, label, trendingLabel, trending }: { placeholder: string; label: string; trendingLabel: string; trending: { slug: string; name: string }[] }) {
  if (usePathname() === "/search") return null;
  return (
    <div className="w-full max-w-2xl">
      <form action="/search" role="search" className="group flex items-center gap-3 rounded-full border-2 border-ink bg-white px-5 py-3 shadow-[4px_4px_0_#111] transition focus-within:shadow-[6px_6px_0_#f5a623] sm:py-3.5">
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink/50" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input name="q" type="search" aria-label={label} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent font-serif text-base outline-none placeholder:text-ink/45 sm:text-lg" />
        <button type="submit" className="hidden rounded-full bg-ink px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white hover:bg-accent sm:block">{label}</button>
      </form>
      {trending.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-widest">
          <span className="text-ink/50">{trendingLabel}:</span>
          {trending.map((t) => (
            <Link key={t.slug} href={`/tag/${t.slug}`} className="rounded-full border border-ink/25 px-2.5 py-0.5 hover:border-ink hover:bg-ink hover:text-white">{t.name}</Link>
          ))}
        </div>
      )}
    </div>
  );
}
