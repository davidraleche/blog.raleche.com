import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { personSlug } from "@/lib/people";
import { Splash } from "@/components/Splash";
import { VisitBeacon } from "@/components/VisitBeacon";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "RALECHE — Learn from the people building tomorrow's tech" },
  alternates: { canonical: "/" },
  openGraph: { url: "/" },
};

const published = () => ({ status: "published", publishedAt: { lte: new Date() } });

/** The homepage: a full-screen splash (today's stories live at /today): a big grainy RALECHE that comes into focus, leaders and words drifting around it, then a few big lines as you scroll, ending on the free briefing. */
export default async function Welcome() {
  const [user, speakers, words, storyCount, wordCount, recent] = await Promise.all([
    getUser(),
    db.post.groupBy({ by: ["speaker"], where: { ...published(), speaker: { not: null } }, _count: true }),
    db.vocabTerm.findMany({ where: { post: published() }, select: { term: true }, orderBy: { post: { publishedAt: "desc" } }, take: 60 }),
    db.post.count({ where: published() }),
    db.vocabTerm.count({ where: { post: published() } }),
    db.post.findMany({ where: published(), orderBy: { publishedAt: "desc" }, take: 4, select: { slug: true, title: true, dek: true, speaker: true, coverImage: true } }),
  ]);
  const leaders = (speakers as { speaker: string | null; _count: number }[])
    .filter((r) => r.speaker)
    .sort((a, b) => b._count - a._count)
    .slice(0, 14)
    .map((r) => ({ name: r.speaker!, href: `/speakers#${personSlug(r.speaker!)}` }));
  const terms = [...new Set(words.map((w) => w.term))].filter((w) => w.length <= 18).slice(0, 12);

  return (
    <>
    <Splash
      signedIn={!!user}
      leaders={leaders}
      words={terms}
      stats={{ stories: storyCount, leaders: speakers.length, words: wordCount }}
      googleEnabled={!!process.env.GOOGLE_CLIENT_ID}
      latest={recent.map((p) => ({ href: `/story/${p.slug}`, title: p.title, dek: p.dek, speaker: p.speaker, cover: p.coverImage }))}
    />
    <VisitBeacon />
    </>
  );
}
