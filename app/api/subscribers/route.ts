import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { welcomeEmail } from "@/lib/welcome-email";

export const maxDuration = 120;

const schema = z.object({
  source: z.string().regex(/^[\w.-]{1,40}$/).default("tts42"),
  // Send raleche.com's welcome email to people added for the first time (on for a live signup, off for a backfill).
  welcome: z.boolean().default(false),
  subscribers: z.array(z.object({ email: z.string().trim().toLowerCase().pipe(z.string().email()), at: z.string().datetime().optional() })).min(1).max(5000),
});

/**
 * Lets tts42.com add its newsletter subscribers to the raleche.com list (Bearer IMPORT_SECRET, the secret the sites already share).
 * New emails are added as subscribed with that source. Emails already on the list are left as they are:
 * someone who unsubscribed from raleche.com is never re-subscribed this way.
 */
export async function POST(req: Request) {
  const secret = process.env.IMPORT_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) return Response.json({ error: "Forbidden" }, { status: 403 });
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: body.error.issues[0]?.message ?? "bad request" }, { status: 400 });
  const { source, welcome, subscribers } = body.data;

  const unique = [...new Map(subscribers.map((s) => [s.email, s])).values()];
  const existing = new Set((await db.subscriber.findMany({ where: { email: { in: unique.map((s) => s.email) } }, select: { email: true } })).map((s) => s.email));
  const fresh = unique.filter((s) => !existing.has(s.email));
  if (fresh.length) await db.subscriber.createMany({ data: fresh.map((s) => ({ email: s.email, source, ...(s.at ? { createdAt: new Date(s.at) } : {}) })), skipDuplicates: true });

  let welcomed = 0;
  if (welcome && fresh.length && fresh.length <= 5) {
    const stories = await db.post.findMany({ where: { status: "published" }, orderBy: { publishedAt: "desc" }, take: 3, select: { title: true, slug: true, dek: true, coverImage: true } });
    for (const s of fresh) {
      const sub = await db.subscriber.findUnique({ where: { email: s.email } });
      if (!sub) continue;
      const { subject, html } = welcomeEmail({ locale: "en", unsubscribeKey: sub.unsubscribeKey, stories });
      if (await sendEmail(sub.email, subject, html)) welcomed++;
    }
  }
  return Response.json({ ok: true, received: unique.length, added: fresh.length, alreadyOnList: unique.length - fresh.length, welcomed });
}
