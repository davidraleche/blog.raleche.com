import { authorized } from "@/lib/social";
import { visitorInsights } from "@/lib/insights";
import { sendEmail } from "@/lib/email";
import { adminEmail } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The day's visitor data for the insights routine (Bearer SOCIAL_SECRET). ?hours= sets the window (default 24, max 168). */
export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "forbidden" }, { status: 403 });
  const hours = Math.min(168, Math.max(1, Number(new URL(req.url).searchParams.get("hours")) || 24));
  return Response.json(await visitorInsights(hours));
}

/** The routine's written report: emailed to the admin only, and kept as the latest report. */
export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { subject?: string; html?: string } | null;
  if (!body?.subject || !body.html || body.html.length > 200_000) return Response.json({ error: "subject and html required" }, { status: 400 });
  const subject = `[RALECHE] ${body.subject.replace(/^\[RALECHE\]\s*/i, "").slice(0, 150)}`;
  const value = JSON.stringify({ at: new Date().toISOString(), subject, html: body.html });
  // Kept as the latest report and under its day (Eastern time) so /admin/insights can show past ones.
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  for (const key of ["insights:last", `insights:${day}`]) await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  const sent = await sendEmail(adminEmail(), subject, body.html);
  return Response.json({ sent, to: "admin" }, { status: sent ? 200 : 502 });
}
