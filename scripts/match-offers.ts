// "Put this to work" for existing stories: asks the Tech Team Strategy advisor agent (A2A) which services fit each one.
//   npx tsx scripts/match-offers.ts --slugs=a,b,c       only these stories (re-matched even if already done)
//   npx tsx scripts/match-offers.ts --all                every published story not matched yet
// Boxes stay admin-only until switched on (admin › any post › "Show boxes to readers").
import { db } from "../lib/db";
import { loadOffers, matchOffers } from "../lib/offers";

async function main() {
  const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
  const slugs = arg("slugs")?.split(",").map((s) => s.trim()).filter(Boolean);
  if (!slugs && !process.argv.includes("--all")) throw new Error("pass --slugs=a,b or --all");
  const posts = await db.post.findMany({
    where: { status: "published", ...(slugs ? { slug: { in: slugs } } : {}) },
    orderBy: { publishedAt: "desc" },
    select: { slug: true, title: true, dek: true, tags: true, speaker: true, body: true, executiveSummary: true },
  });
  for (const p of posts) {
    if (!slugs && (await loadOffers(p.slug))) continue;
    try {
      const s = await matchOffers(p);
      console.log(`${p.slug}: ${s.length ? s.map((x) => `${x.name} (${x.priceText})`).join(" | ") : "no match"}`);
    } catch (e) {
      console.log(`${p.slug}: FAILED ${(e as Error).message}`);
    }
  }
}

main().finally(() => db.$disconnect());
