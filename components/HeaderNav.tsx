"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** The two desktop links. Explore is the highlighted way in; the current page is marked. */
export function HeaderNav({ home, explore }: { home: string; explore: string }) {
  const path = usePathname();
  const base = "whitespace-nowrap rounded-full px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.15em] transition";
  return (
    <nav className="hidden items-center gap-1 md:flex">
      <Link href="/" aria-current={path === "/" ? "page" : undefined} className={`${base} ${path === "/" ? "bg-ink text-white" : "hover:bg-ink/5"}`}>{home}</Link>
      <Link href="/explore" data-intro aria-current={path.startsWith("/explore") ? "page" : undefined}
        className={`${base} flex items-center gap-1.5 ${path.startsWith("/explore") ? "bg-ink text-terminal-amber" : "bg-terminal-amber text-ink hover:bg-ink hover:text-terminal-amber"}`}>
        <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
        {explore}
      </Link>
    </nav>
  );
}
