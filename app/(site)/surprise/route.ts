import { redirect } from "next/navigation";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** "Surprise me": a random published story. */
export async function GET() {
  const where = { status: "published", publishedAt: { lte: new Date() } };
  const n = await db.post.count({ where });
  const post = n ? await db.post.findFirst({ where, orderBy: { publishedAt: "desc" }, skip: Math.floor(Math.random() * n), select: { slug: true } }) : null;
  redirect(post ? `/story/${post.slug}` : "/explore");
}
