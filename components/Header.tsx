import Link from "next/link";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { BCP47, LOCALES, LOCALE_LABEL, LOCALE_NAME } from "@/lib/i18n/messages";
import { Logo } from "./Logo";
import { tagIndex } from "@/lib/tags";
import { getI18n } from "@/lib/i18n/server";
import { HeaderNav } from "./HeaderNav";
import { SearchOverlay } from "./SearchOverlay";
import { MobileTabBar } from "./MobileTabBar";

/**
 * One slim sticky bar: logo (home), Home and Explore, then search, language and the account.
 * Everything else (stories, topics, people, quotes, vocabulary, books, games, summaries) is one tap away on /explore.
 * Phones get a bottom tab bar instead of the links.
 */
export async function Header() {
  const [user, name, { locale, t }, tags, storyCount] = await Promise.all([
    getUser(),
    db.setting.findUnique({ where: { key: "siteName" } }),
    getI18n(),
    tagIndex(),
    db.post.count({ where: { status: "published", publishedAt: { lte: new Date() } } }),
  ]);
  const trending = [...tags.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 6).map(([slug, tg]) => ({ slug, name: tg.name }));
  const pill = "whitespace-nowrap rounded-full px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.15em]";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-ink/15 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:gap-6">
          <Link href="/" aria-label={t("homeNav")} className="shrink-0"><Logo text={name?.value || "RALECHE"} size="sm" /></Link>
          <HeaderNav home={t("homeNav")} explore={t("exploreNav")} />
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <SearchOverlay
              label={t("search")}
              placeholder={t("searchHint", { n: storyCount })}
              trendingLabel={t("trending")}
              trending={trending}
              exploreLabel={t("exploreNav")}
            />
            <details className="relative">
              <summary title={t("language")} className="cursor-pointer list-none rounded-full px-2 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-ink/70 hover:bg-ink/5 hover:text-ink [&::-webkit-details-marker]:hidden">
                {LOCALE_LABEL[locale]}<span aria-hidden className="ml-0.5 text-ink/40">▾</span>
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-40 overflow-hidden rounded-xl border border-ink/15 bg-white py-1 shadow-lg">
                {LOCALES.map((l) => (
                  <a key={l} href={`/api/lang?l=${l}`} hrefLang={l} lang={l} aria-current={l === locale ? "true" : undefined}
                    className={`flex items-center justify-between px-3 py-2 text-sm hover:bg-ink/5 ${l === locale ? "font-bold" : ""}`}>
                    {LOCALE_NAME[l]}<span className="font-mono text-[10px] text-ink/40">{LOCALE_LABEL[l]}</span>
                  </a>
                ))}
              </div>
            </details>
            {user?.role === "ADMIN" && <Link href="/admin" className={`${pill} hidden text-terminal-amber hover:bg-ink hover:text-terminal-amber sm:inline-block`}>{t("admin")}</Link>}
            {user ? (
              <>
                <Link href="/store" title={t("tokenBalanceTitle")} className={`${pill} hidden items-center gap-1.5 border border-terminal-amber/70 sm:flex hover:bg-terminal-amber`}>
                  <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-terminal-amber" />
                  {user.tokenBalance.toLocaleString(BCP47[locale])}
                </Link>
                <Link href="/account" title={t("account")} className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-mono text-xs font-bold uppercase text-white hover:bg-accent">
                  {(user.name || user.email || "?").trim().charAt(0)}
                </Link>
              </>
            ) : (
              <>
                <Link href="/signin" className={`${pill} hidden hover:bg-ink/5 sm:inline-block`}>{t("signIn")}</Link>
                <Link href="/signin" title={t("joinFreeTitle")} className={`${pill} bg-ink text-white hover:bg-accent max-sm:px-2.5 max-sm:tracking-normal`}>{t("joinFree")}</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <MobileTabBar home={t("homeNav")} explore={t("exploreNav")} search={t("search")} you={user ? t("account") : t("signIn")} youHref={user ? "/account" : "/signin"} />
    </>
  );
}
