import Link from "next/link";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { BCP47 } from "@/lib/i18n/messages";
import { Logo } from "./Logo";
import { LanguageToggle } from "./LanguageToggle";
import { HeaderSearch } from "./HeaderSearch";
import { BriefingButton } from "./BriefingButton";
import { tagIndex } from "@/lib/tags";
import { NavMenu } from "./NavMenu";
import { getI18n } from "@/lib/i18n/server";
import { localizeFields } from "@/lib/localize";

export async function Header() {
  const [user, rawCategories, name, { locale, t, date: fmtDate }, tags, storyCount] = await Promise.all([
    getUser(),
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
    db.setting.findUnique({ where: { key: "siteName" } }),
    getI18n(),
    tagIndex(),
    db.post.count({ where: { status: "published", publishedAt: { lte: new Date() } } }),
  ]);
  const trending = [...tags.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 5).map(([slug, tg]) => ({ slug, name: tg.name }));
  const categories = await localizeFields(locale, rawCategories, ["name"]);
  const date = fmtDate(new Date(), { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <header className="border-b border-ink bg-white">
      <div className="bg-ink text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 font-mono text-[11px] uppercase tracking-[0.15em]">
          <span className="hidden sm:block">{date}</span>
          <div className="ml-auto flex items-center gap-4 sm:gap-5">
            <LanguageToggle locale={locale} label={t("language")} />
            {user?.role === "ADMIN" && <Link href="/admin" className="text-terminal-amber hover:underline">{t("admin")}</Link>}
            {user ? (
              <Link href="/account" className="hover:underline">{user.name?.split(" ")[0] || t("account")}</Link>
            ) : (
              <>
                <Link href="/signin" className="hover:underline">{t("signIn")}</Link>
                <Link href="/signin" title={t("joinFreeTitle")} className="bg-terminal-amber px-2.5 py-0.5 font-bold text-ink hover:bg-white">{t("joinFree")}</Link>
              </>
            )}
            {user && (
              <Link href="/store" title={t("tokenBalanceTitle")} className="flex items-center gap-1.5 border border-terminal-amber/60 px-2 py-0.5 text-terminal-amber hover:bg-terminal-amber hover:text-ink">
                <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-terminal-amber" />
                {user.tokenBalance.toLocaleString(BCP47[locale])} <span className="hidden sm:inline">{t("tokensLabel")}</span>
              </Link>
            )}
          </div>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 py-6">
        <Link href="/"><Logo text={name?.value || "RALECHE"} /></Link>
        <HeaderSearch placeholder={t("searchHint", { n: storyCount })} label={t("search")} trendingLabel={t("trending")} trending={trending} />
      </div>
      <nav className="border-t border-ink/10">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5">
          <ul className="flex min-w-0 flex-1 items-center gap-6 overflow-x-auto font-mono text-[11px] font-bold uppercase tracking-[0.18em] [scrollbar-width:none]">
            <li><Link href="/blog" className="whitespace-nowrap hover:text-accent">{t("storiesNav")}</Link></li>
            <NavMenu label={t("exploreNav")} href="/explore" items={[
              { href: "/explore#topics", label: t("exploreTopics") },
              { href: "/speakers", label: t("speakers") },
              { href: "/hosts", label: t("hosts") },
              { href: "/vocabulary/words", label: t("glossaryTitle") },
              { href: "/quotes", label: t("quotesNav") },
              { href: "/books", label: t("books") },
              ...categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name })),
            ]} />
            <NavMenu label={t("play")} href="/play" items={[
              { href: "/play", label: t("wheelTitle"), note: t("wheelDek") },
              { href: "/vocabulary", label: t("vocabGameTitle"), note: t("vocabMenuPlay") },
              { href: "/quotes", label: t("quoteGameTitle") },
            ]} />
            <li><Link href="/memos" className="whitespace-nowrap text-accent hover:underline">{t("memoNavShort")}</Link></li>
            <li><Link href="/membership" className="whitespace-nowrap hover:text-accent">{t("membership")}</Link></li>
          </ul>
          <BriefingButton label={t("getTheBriefing")} text={t("briefingInbox")} />
        </div>
      </nav>
    </header>
  );
}
