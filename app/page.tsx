import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { personSlug } from "@/lib/people";
import { Splash } from "@/components/Splash";
import { VisitBeacon } from "@/components/VisitBeacon";
import { IntroAgent } from "@/components/IntroAgent";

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
    db.vocabTerm.findMany({ where: { post: published() }, select: { term: true, post: { select: { slug: true } } }, orderBy: { post: { publishedAt: "desc" } }, take: 200 }),
    db.post.count({ where: published() }),
    db.vocabTerm.count({ where: { post: published() } }),
    db.post.findMany({ where: published(), orderBy: { publishedAt: "desc" }, take: 4, select: { slug: true, title: true, dek: true, speaker: true, coverImage: true } }),
  ]);
  const leaders = (speakers as { speaker: string | null; _count: number }[])
    .filter((r) => r.speaker)
    .sort((a, b) => b._count - a._count)
    .slice(0, 14)
    .map((r) => ({ name: r.speaker!, href: `/speakers#${personSlug(r.speaker!)}` }));
  const seen = new Set<string>(), perStory = new Map<string, number>();
  const terms = words
    .filter((w) => {
      const k = w.term.toLowerCase(), n = perStory.get(w.post.slug) ?? 0;
      if (w.term.length > 18 || seen.has(k) || n >= 2) return false; // at most two words per story, so the bubbles lead to different stories
      seen.add(k); perStory.set(w.post.slug, n + 1); return true;
    })
    .slice(0, 12)
    .map((w) => ({ label: w.term, href: `/story/${w.post.slug}#vocabulary` }));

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
    {!user && <IntroAgent />}
    </>
  );
}
