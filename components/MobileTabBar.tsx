"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICON = {
  home: <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />,
  explore: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  you: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
};

/** Phones only: Home, Explore, Search and the account, within thumb reach. The site layout adds a spacer so the footer stays clear of it. */
export function MobileTabBar({ home, explore, search, you, youHref }: { home: string; explore: string; search: string; you: string; youHref: string }) {
  const path = usePathname();
  const tabs = [
    { key: "home" as const, href: "/", label: home, on: path === "/" },
    { key: "explore" as const, href: "/explore", label: explore, on: path.startsWith("/explore") },
    { key: "search" as const, href: "/search", label: search, on: path.startsWith("/search") },
    { key: "you" as const, href: youHref, label: you, on: path.startsWith("/account") || path.startsWith("/signin") },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/15 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="grid grid-cols-4">
          {tabs.map((t) => (
            <li key={t.key}>
              <Link href={t.href} data-intro={t.key === "explore" ? "" : undefined} aria-current={t.on ? "page" : undefined}
                onClick={(e) => { if (t.key === "search" && path !== "/search") { e.preventDefault(); window.dispatchEvent(new Event("open-search")); } }}
                className={`flex flex-col items-center gap-0.5 py-2 font-mono text-[10px] font-bold uppercase tracking-widest ${t.on ? (t.key === "explore" ? "text-accent" : "text-ink") : "text-ink/50"}`}>
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${t.on ? "bg-terminal-amber/40" : t.key === "explore" ? "bg-terminal-amber" : ""}`}>
                  <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICON[t.key]}</svg>
                </span>
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
    </nav>
  );
}
