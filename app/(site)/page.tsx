import Link from "next/link";
import { db } from "@/lib/db";
import { GridCard, NumberedList } from "@/components/Cards";
import { NewsletterForm } from "@/components/NewsletterForm";
import { AdSlot } from "@/components/Ads";
import { getUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { localizePosts, localizeFields } from "@/lib/localize";
import { isValidQuiz } from "@/lib/quiz";
import { getSpeakerQuotes } from "@/lib/quotes";
import { translateMany } from "@/lib/translate";
import { personSlug } from "@/lib/people";
import { QuizTeaser, QuoteGuess } from "@/components/HomeTeasers";

export const metadata = { alternates: { canonical: "/" }, openGraph: { url: "/" } };

// A function, so "now" is the time of each request (a constant froze it at server start and hid stories published since).
const published = () => ({ status: "published", publishedAt: { lte: new Date() } });

export default async function Home() {
  const { locale, t } = await getI18n();
  const [rawPosts, rawPopular, rawCategories, user, speakers, wordCount, quizRow, quotes] = await Promise.all([
    db.post.findMany({ where: published(), include: { category: true }, orderBy: { publishedAt: "desc" }, take: 40 }), // newest story is the center (hero) story
    db.post.findMany({ where: published(), include: { category: true }, orderBy: { views: "desc" }, take: 5 }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { posts: { where: published(), include: { category: true }, orderBy: { publishedAt: "desc" }, take: 4 } } }),
    getUser(),
    db.post.groupBy({ by: ["speaker"], where: { ...published(), speaker: { not: null } }, _count: true }),
    db.vocabTerm.count({ where: { post: published() } }),
    // The newest story that has a quiz, for the "Test yourself" question.
    db.quiz.findFirst({ where: { post: published() }, orderBy: { post: { publishedAt: "desc" } }, select: { questions: true, post: { select: { slug: true, title: true, englishOnly: true } } } }),
    getSpeakerQuotes(locale).catch(() => []),
  ]);
  const storyCount = await db.post.count({ where: published() });
  const subscribed = user?.email ? (await db.subscriber.findUnique({ where: { email: user.email }, select: { status: true } }))?.status === "subscribed" : false;
  // One translation batch for every story on the page.
  const sections = rawCategories.filter((c) => c.posts.length);
  const all = await localizePosts(locale, [...rawPosts, ...rawPopular, ...sections.flatMap((c) => c.posts)]);
  const posts = all.slice(0, rawPosts.length);
  const popular = all.slice(rawPosts.length, rawPosts.length + rawPopular.length);
  let offset = rawPosts.length + rawPopular.length;
  const names = await localizeFields(locale, sections, ["name"]);
  const categories = sections.map((c, i) => {
    const p = all.slice(offset, offset + c.posts.length);
    offset += c.posts.length;
    return { ...c, name: names[i].name, posts: p };
  });
  if (!posts.length) return <p className="mx-auto max-w-7xl px-4 py-20 font-serif text-xl">{t("noStories")}</p>;

  const [hero, ...rest] = posts;
  const today = rest.slice(0, 3);
  const grid = rest.slice(3, 9);
  const leaders = (speakers as { speaker: string | null; _count: number }[])
    .filter((r) => r.speaker)
    .sort((a, b) => b._count - a._count || a.speaker!.localeCompare(b.speaker!))
    .slice(0, 16)
    .map((r) => r.speaker!);

  // "Test yourself": the first question of the newest quiz, in the reader's language.
  const quiz = quizRow && isValidQuiz(quizRow.questions) ? quizRow.questions[0] : null;
  let quizText: string[] = quiz ? [quiz.q, ...quiz.options] : [];
  if (quiz && !quizRow!.post.englishOnly && locale !== "en") quizText = await translateMany(locale, quizText).catch(() => quizText);
  const [quizTitle] = quizRow ? await localizeFields(locale, [{ title: quizRow.post.title }], ["title"]).then((r) => r.map((x) => x.title)).catch(() => [quizRow.post.title]) : [""];

  // "Who said it?": today's quote and two other speakers to choose from.
  const day = Math.floor(Date.now() / 864e5);
  const quote = quotes.length ? quotes[(day * 7) % quotes.length] : null;
  const others = [...new Set(quotes.map((q) => q.speaker))].filter((n) => n !== quote?.speaker);
  const choices = quote ? [quote.speaker, others[day % Math.max(1, others.length)], others[(day + 3) % Math.max(1, others.length)]].filter((v, i, a) => v && a.indexOf(v) === i) : [];
  const shuffled = choices.map((c, i) => ({ c, k: (i * 7 + day) % 5 })).sort((a, b) => a.k - b.k).map((x) => x.c);

  return (
    <div className="mx-auto max-w-7xl px-4">
      {/* Hero: the mission, then the free briefing and a free account, with today's lead story beside it. */}
      <section className="grid items-center gap-10 border-b-[3px] border-ink py-10 lg:grid-cols-[1.15fr_1fr] lg:py-14">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-accent">{t("heroKicker")}</p>
          {user ? (
            <>
              <h1 className="hed mt-3 text-5xl leading-[0.95] sm:text-6xl">{t("heroWelcome", { name: user.name?.split(" ")[0] || t("account") })}</h1>
              <p className="mt-4 max-w-xl font-serif text-xl text-ink/70">{t("heroWelcomeDek")}</p>
              <p className="sr-only">{t("heroMission")}</p>
            </>
          ) : (
            <>
              <h1 className="hed mt-3 text-5xl leading-[0.95] sm:text-6xl xl:text-7xl">{t("heroMission")}</h1>
              <p className="mt-4 max-w-xl font-serif text-xl text-ink/70">{t("heroSub")}</p>
            </>
          )}
          {!subscribed && (
            <div className="mt-6 max-w-xl">
              <p className="mb-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em]">{t("getTheBriefing")}</p>
              <NewsletterForm source="home-hero" />
            </div>
          )}
          {!user && (
            <p className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-ink/60">
              {t("heroOr")}
              <a href="/api/auth/google?next=/" className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-3 py-1 font-bold text-ink hover:bg-ink hover:text-white">
                <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z"/></svg>
                {t("heroGoogle")}
              </a>
            </p>
          )}
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.2em] text-ink/50">{t("heroStats", { s: storyCount, p: speakers.length, w: wordCount.toLocaleString() })}</p>
        </div>
        <div className="border-[3px] border-ink bg-white p-4 shadow-[6px_6px_0_#111]"><GridCard post={hero} /></div>
      </section>

      <section className="py-10">
        <h2 className="hed rule pt-3 text-3xl">{t("todayTitle")}</h2>
        <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-3">
          {today.map((p) => <GridCard key={p.id} post={p} />)}
        </div>
      </section>

      {(quiz || quote) && (
        <section className="grid gap-8 py-6 lg:grid-cols-2">
          {quiz && quizRow && (
            <QuizTeaser q={quizText[0]} options={quizText.slice(1)} answer={quiz.answer} slug={quizRow.post.slug} title={quizTitle} signedIn={!!user}
              labels={{ title: t("homeQuizTitle"), from: t("quizFrom"), right: t("quizRight"), wrong: t("quizWrong"), signInDek: t("quizSignInDek"), playFull: t("quizPlayFull"), google: t("heroGoogle"), email: t("quizEmail") }} />
          )}
          {quote && choices.length > 1 && (
            <QuoteGuess text={quote.text} speaker={quote.speaker} slug={quote.slug} choices={shuffled}
              labels={{ title: t("guessTitle"), right: t("guessRight"), wrong: t("guessWrong"), read: t("guessRead"), more: t("guessMore") }} />
          )}
        </section>
      )}

      {leaders.length > 0 && (
        <section className="py-10">
          <div className="rule flex flex-wrap items-baseline justify-between gap-2 pt-3">
            <div>
              <h2 className="hed text-3xl">{t("leadersTitle")}</h2>
              <p className="font-serif text-lg text-ink/60">{t("leadersDek")}</p>
            </div>
            <Link href="/speakers" className="kicker hover:underline">{t("exploreSeeAll")} →</Link>
          </div>
          <div className="mt-5 flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
            {leaders.map((n) => (
              <Link key={n} href={`/speakers#${personSlug(n)}`} className="group flex w-24 shrink-0 flex-col items-center gap-2 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-ink bg-terminal-amber font-display text-2xl font-extrabold transition group-hover:-translate-y-0.5 group-hover:bg-ink group-hover:text-terminal-amber">
                  {n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}
                </span>
                <span className="line-clamp-2 font-mono text-[10px] font-bold uppercase leading-tight tracking-wider group-hover:text-accent">{n}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {user ? (
        <section className="my-10 grid items-center gap-6 bg-accent px-6 py-8 text-white md:grid-cols-[1fr_auto] md:px-10">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/80">{t("tokenEconomy")} · {t("youHaveTokens", { n: user.tokenBalance })}</p>
            <h2 className="hed mt-2 text-4xl md:text-5xl">{t("promoTokensTitle")}</h2>
            <p className="mt-2 font-serif text-lg text-white/90">{t("promoTokensText")}</p>
          </div>
          <Link href="/store" className="btn bg-ink text-white hover:bg-white hover:text-ink">{t("getTokens")}</Link>
        </section>
      ) : (
        <section className="my-10 grid items-center gap-8 border-[3px] border-ink bg-terminal-amber px-6 py-8 shadow-[6px_6px_0_#111] md:grid-cols-[1fr_auto] md:px-10">
          <div>
            <h2 className="hed text-4xl md:text-5xl">{t("freeTitle")}</h2>
            <ul className="mt-4 grid gap-2 font-serif text-lg sm:grid-cols-2">
              {[t("free1"), t("free2"), t("free3"), t("free4")].map((f) => (
                <li key={f} className="flex items-center gap-2"><span aria-hidden className="font-mono font-bold">✓</span>{f}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <a href="/api/auth/google?next=/" className="btn-dark text-center">{t("heroGoogle")}</a>
            <Link href="/signin" className="btn border-2 border-ink bg-white text-center hover:bg-ink hover:text-white">{t("joinFree")}</Link>
          </div>
        </section>
      )}

      <section className="grid gap-12 py-8 lg:grid-cols-[1fr_340px]">
        <div>
          <h2 className="hed rule pt-3 text-3xl">{t("theLatest")}</h2>
          <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
            {(grid.length ? grid : rest).map((p) => <GridCard key={p.id} post={p} />)}
          </div>
        </div>
        <NumberedList title={t("mostPopular")} posts={popular} />
      </section>

      <AdSlot name="feed" />

      {!subscribed && <section className="my-12 bg-ink px-6 py-12 text-white md:px-12">
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <p className="kicker text-terminal-amber">{t("newsletter")}</p>
            <h2 className="hed mt-2 text-5xl">{t("getTheBriefing")}</h2>
            <p className="mt-3 font-serif text-lg text-white/70">{t("briefingText")}</p>
          </div>
          <NewsletterForm dark source="home" />
        </div>
      </section>}

      {categories.map((c) => (
        <section key={c.id} className="py-8">
          <div className="rule flex items-baseline justify-between pt-3">
            <h2 className="hed text-3xl">{c.name}</h2>
            <Link href={`/category/${c.slug}`} className="kicker hover:underline">{t("moreIn", { name: c.name })}</Link>
          </div>
          <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {c.posts.map((p) => <GridCard key={p.id} post={p} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
