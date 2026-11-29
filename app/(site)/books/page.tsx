import Link from "next/link";
import { db } from "@/lib/db";
import { getI18n } from "@/lib/i18n/server";
import { amazonTag, amazonUrl } from "@/lib/books";
import { BookCover } from "@/components/BookCover";
import type { Messages } from "@/lib/i18n/messages";
import { AmazonButton } from "@/components/AmazonButton";
import { BookShareVideo } from "@/components/BookShareVideo";
import { bookMiniVideos } from "@/lib/story-videos";
import { readerGate } from "@/lib/gate";
import { SignInGate } from "@/components/SignInGate";
import { shareCodeFor } from "@/lib/share-rewards";
import { SHARE_REWARD } from "@/lib/tokens";

const SHARE_KEYS = ["shareVideoVertical", "shareVideoVerticalFor", "shareVideoWide", "shareVideoWideFor", "shareVideoDownload", "shareVideoShare", "shareVideoCopyCaption", "shareVideoCopyLink", "shareVideoCopied", "shareVideoOn", "shareVideoIntentTip", "shareVideoUploadTitle", "shareVideoStep1", "shareVideoStep2", "shareVideoStep3", "shareVideoOpen", "shareVideoShareFailed", "shareVideoSeeCaption", "shareVideoEarn", "shareVideoEarnSignIn", "shareVideoSignIn"] as const;

export const metadata = { title: "Books", description: "The books RALECHE guests read, recommend and wrote, with where they talked about them.", alternates: { canonical: "/books" } };

export default async function Books() {
  const { t } = await getI18n();
  const [books, tag, videos, { user, gated, crawler }] = await Promise.all([
    db.book.findMany({
      where: { mentions: { some: { post: { status: "published" } } } },
      include: { mentions: { where: { post: { status: "published" } }, include: { post: { select: { slug: true, title: true } } } } },
    }),
    amazonTag(),
    bookMiniVideos(),
    readerGate(),
  ]);
  // Books with a 5-second share video: the panel to post it, with the reader's share code when signed in.
  const withVideo = books.filter((b) => videos[b.slug]);
  const shareCode = withVideo.length && user ? await shareCodeFor(user.id).catch(() => null) : null;
  const shareLabels = {
    ...Object.fromEntries(SHARE_KEYS.map((k) => [k, t(k, { platform: "{platform}", n: SHARE_REWARD })])),
    shareVideoTitle: t("bookVideoTitle"),
    shareVideoBadge: t("bookVideoBadge"),
    shareVideoDek: t("bookVideoDek"),
  };
  // Most-mentioned first.
  books.sort((a, b) => b.mentions.length - a.mentions.length || a.title.localeCompare(b.title));

  // Signed-out readers see the most-mentioned half; the rest needs a free sign-in.
  const half = gated ? Math.ceil(books.length / 2) : books.length;
  const free = books.slice(0, half);
  const rest = books.slice(half);
  const card = (b: (typeof books)[number]) => (
          <article key={b.id} id={b.slug} className="flex scroll-mt-24 gap-4 border-t-[3px] border-ink pt-4">
            <BookCover title={b.title} author={b.author} coverUrl={b.coverUrl} />
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 className="hed text-2xl leading-tight">{b.title}</h2>
              <p className="font-mono text-[11px] uppercase tracking-widest text-ink/60">{b.author}</p>
              <ul className="mt-3 space-y-2 font-serif text-sm">
                {b.mentions.map((m) => (
                  <li key={m.id}>
                    <span className="font-bold">{m.who}</span> {t(`relation_${m.relation}` as keyof Messages)}
                    {m.note && <span className="text-ink/70">: “{m.note}”</span>}{" "}
                    <Link href={`/story/${m.post.slug}`} className="text-accent hover:underline">{t("inStory")} {m.post.title.length > 60 ? `${m.post.title.slice(0, 60)}…` : m.post.title}</Link>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center gap-3 self-start">
                <AmazonButton href={amazonUrl(b, tag)} label={t("buyOnAmazon")} className="h-10" />
                {videos[b.slug] && (
                  <BookShareVideo
                    buttonLabel={t("bookVideoLink")} closeLabel={t("close")}
                    slug={b.slug} storyUrl={`https://raleche.com/books/${b.slug}`} videoBase={`/books/${b.slug}/video`} sectionId={`share-${b.slug}`} linkLabel="More on raleche.com" buyLink={{ label: "Buy here (affiliate link)", url: amazonUrl(b, tag) }}
                    formats={videos[b.slug].formats} speaker={videos[b.slug].speaker} text={videos[b.slug].text} credit={videos[b.slug].credit} hashtags={videos[b.slug].hashtags} labels={shareLabels}
                    shareCode={shareCode} signinHref={user ? undefined : `/signin?next=${encodeURIComponent(`/books#share-${b.slug}`)}`}
                  />
                )}
              </div>
            </div>
          </article>);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <p className="kicker">{t("books")}</p>
      <h1 className="hed border-b-[3px] border-ink pb-4 text-7xl sm:text-9xl">{t("booksTitle")}</h1>
      <p className="mt-4 max-w-2xl font-serif text-xl text-ink/70">{t("booksDek")}</p>

      {books.length === 0 && <p className="py-16 font-serif text-xl text-ink/60">{t("noBooks")}</p>}

      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{free.map(card)}</div>
      {gated && rest.length > 0 && (crawler ? (
        <div className="signin-gated mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{rest.map(card)}</div>
      ) : (
        <div className="signin-gated mt-8">
          <SignInGate
            next="/books" googleEnabled={!!process.env.GOOGLE_CLIENT_ID}
            labels={{ kicker: t("gateKicker"), title: t("gateBooksTitle"), text: t("gateBooksText"), google: t("continueGoogle"), email: t("gateEmail"), note: t("gateNote"), perks: t("gatePerks") }}
            preview={<div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{rest.slice(0, 3).map(card)}</div>}
          />
        </div>
      ))}

      <p className="mt-16 border-t border-ink/15 pt-4 font-mono text-[11px] uppercase tracking-widest text-ink/50">{t("affiliateNote")}</p>
    </div>
  );
}
