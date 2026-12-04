import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { BOT_UA } from "@/lib/seo";
import { clientIp, countryOf } from "@/lib/geo";
import { introOption } from "@/lib/intro-options";

const VISITOR = "vid"; // same first-party visitor cookie as /api/track

/** A first name, cleaned: letters, spaces, apostrophes and hyphens only, at most 40 characters. */
function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const n = v.normalize("NFC").replace(/[^\p{L}\p{M}' .-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return n.length >= 1 ? n : null;
}

/**
 * The homepage welcome guide: saves the name a visitor types (with their IP and country), then what they're looking for.
 * Body: { name } on the first step, { interest } on the second. One row per visitor cookie (answering again updates it).
 */
/** The name this visitor already gave (by their visitor cookie), so the guide can greet them instead of asking again. */
export async function GET() {
  const vid = (await cookies()).get(VISITOR)?.value;
  if (!vid) return Response.json({ name: null });
  const row = await db.visitorIntro.findUnique({ where: { visitorId: vid }, select: { name: true } });
  return Response.json({ name: row?.name ?? null }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { name?: unknown; interest?: unknown } | null;
  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  if (BOT_UA.test(ua) && !/Mozilla\/5\.0 .*(Chrome|Safari|Firefox)\//.test(ua)) return Response.json({ ok: true });

  const jar = await cookies();
  let visitorId = jar.get(VISITOR)?.value;
  if (!visitorId || !/^[\w-]{10,40}$/.test(visitorId)) {
    visitorId = crypto.randomBytes(12).toString("base64url");
    jar.set(VISITOR, visitorId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 86400 });
  }

  const name = cleanName(body?.name);
  if (name) {
    const ip = clientIp(h);
    const data = { name, ip, country: countryOf(ip), userAgent: ua.slice(0, 300) };
    await db.visitorIntro.upsert({ where: { visitorId }, create: { visitorId, ...data }, update: data });
    return Response.json({ ok: true, name });
  }

  const interest = introOption(typeof body?.interest === "string" ? body.interest : null);
  if (interest) {
    await db.visitorIntro.updateMany({ where: { visitorId }, data: { interest: interest.key } });
    return Response.json({ ok: true, href: interest.href });
  }
  return Response.json({ error: "name or interest required" }, { status: 400 });
}
