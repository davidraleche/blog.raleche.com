import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { db as defaultDb } from "./db";

/**
 * "Put this to work": the Tech Team Strategy services that fit a story, asked from the tech-team-strategy.com
 * advisor agent over A2A (JSON-RPC message/send, skill match_services). Saved per story in the Setting table
 * (offers:<slug>) so no schema change is needed. Prices and links are refreshed from the agent once a day.
 * Any failure just leaves the story without the box; publishing never waits on it.
 */
export type Offer = { id: string; name: string; url: string; price: number; priceText: string; consultOnly: boolean; why: string };
export type StoryOffers = { at: string; refreshedAt: string; services: Offer[] };

const A2A_URL = () => (process.env.TTS42_A2A_URL || "https://tech-team-strategy.com/api/a2a").trim();
const key = (slug: string) => `offers:${slug}`;
const DAY = 864e5;

async function sendTask(data: Record<string, unknown>): Promise<Offer[]> {
  const secret = process.env.IMPORT_SECRET;
  if (!secret) throw new Error("IMPORT_SECRET is not set");
  const res = await fetch(A2A_URL(), {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: randomUUID(),
      method: "message/send",
      params: { message: { kind: "message", role: "user", messageId: randomUUID(), parts: [{ kind: "data", data }] } },
    }),
  });
  const j = (await res.json().catch(() => ({}))) as {
    result?: { artifacts?: { name?: string; parts?: { kind?: string; data?: { services?: Offer[] } }[] }[] };
    error?: { message?: string };
  };
  if (!res.ok || j.error) throw new Error(`advisor agent: ${j.error?.message ?? `HTTP ${res.status}`}`);
  const services = j.result?.artifacts?.flatMap((a) => a.parts ?? []).find((p) => p.kind === "data" && p.data?.services)?.data?.services ?? [];
  return services
    .filter((s) => s && typeof s.id === "string" && /^https:\/\/(www\.)?tech-team-strategy\.com\//.test(s.url ?? ""))
    .slice(0, 3)
    .map((s) => ({ id: s.id, name: String(s.name), url: s.url, price: Number(s.price) || 0, priceText: String(s.priceText ?? ""), consultOnly: !!s.consultOnly, why: String(s.why ?? "").slice(0, 240) }));
}

/** The "At a glance" bullets of the executive summary: the story's key points in a few lines. */
function keyPoints(summary: string | null | undefined, body: string) {
  const m = summary?.match(/##\s*At a glance\s*\n([\s\S]*?)(\n##\s|$)/i);
  return (m ? m[1] : body).replace(/\s+\n/g, "\n").trim().slice(0, 3000);
}

export async function loadOffers(slug: string, db: PrismaClient = defaultDb): Promise<StoryOffers | null> {
  const row = await db.setting.findUnique({ where: { key: key(slug) } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as StoryOffers;
  } catch {
    return null;
  }
}

async function save(slug: string, value: StoryOffers, db: PrismaClient) {
  const v = JSON.stringify(value);
  await db.setting.upsert({ where: { key: key(slug) }, create: { key: key(slug), value: v }, update: { value: v } });
}

export async function clearOffers(slug: string, db: PrismaClient = defaultDb) {
  await db.setting.deleteMany({ where: { key: key(slug) } });
}

/** Ask the advisor agent which services fit this story, and save the answer (an empty list means "none fit"). */
export async function matchOffers(
  post: { slug: string; title: string; dek?: string | null; tags?: string | null; speaker?: string | null; body: string; executiveSummary?: string | null },
  db: PrismaClient = defaultDb,
): Promise<Offer[]> {
  const site = (process.env.APP_URL || "https://raleche.com").replace(/\/$/, "");
  const services = await sendTask({
    article: {
      title: post.title,
      dek: post.dek ?? undefined,
      tags: post.tags ?? undefined,
      speaker: post.speaker ?? undefined,
      summary: keyPoints(post.executiveSummary, post.body),
      url: `${site}/story/${post.slug}`,
    },
    max: 3,
  });
  const now = new Date().toISOString();
  await save(post.slug, { at: now, refreshedAt: now, services }, db);
  return services;
}

/** Current names, prices and links for a story's saved services, at most once a day. Keeps the old ones on failure. */
export async function refreshOfferPrices(slug: string, db: PrismaClient = defaultDb) {
  const saved = await loadOffers(slug, db);
  if (!saved?.services.length || Date.now() - new Date(saved.refreshedAt).getTime() < DAY) return;
  const fresh = await sendTask({ serviceIds: saved.services.map((s) => s.id) });
  const services = saved.services
    .map((s) => {
      const f = fresh.find((x) => x.id === s.id);
      return f ? { ...f, why: s.why } : null; // a service no longer sold disappears
    })
    .filter((s): s is Offer => !!s);
  await save(slug, { ...saved, refreshedAt: new Date().toISOString(), services }, db);
}

/** Link to the service, tagged so tech-team-strategy.com can count the visits each story brings. */
export const offerHref = (o: Offer, slug: string) => {
  const u = new URL(o.url);
  u.searchParams.set("utm_source", "raleche");
  u.searchParams.set("utm_campaign", `story-${slug}`);
  return u.toString();
};
