"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { clearOffers, matchOffers } from "@/lib/offers";

/** Ask the Tech Team Strategy advisor agent again which services fit this story. */
export async function rematchOffers(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const post = await db.post.findUnique({ where: { id }, select: { slug: true, title: true, dek: true, tags: true, speaker: true, body: true, executiveSummary: true } });
  if (!post) return;
  let msg = "offers=matched";
  try {
    await matchOffers(post);
  } catch (e) {
    msg = `offers=${encodeURIComponent((e as Error).message.slice(0, 120))}`;
  }
  revalidatePath(`/story/${post.slug}`);
  redirect(`/admin/posts/${id}?${msg}#offers`);
}

/** Remove the box from this story (until it is matched again). */
export async function removeOffers(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const post = await db.post.findUnique({ where: { id }, select: { slug: true } });
  if (!post) return;
  await clearOffers(post.slug);
  revalidatePath(`/story/${post.slug}`);
  redirect(`/admin/posts/${id}?offers=removed#offers`);
}

/** Show the "Put this to work" boxes to every reader, or only to the admin (preview). */
export async function setOffersLive(form: FormData) {
  await requireAdmin();
  const value = form.get("live") === "1" ? "1" : "0";
  await db.setting.upsert({ where: { key: "offersLive" }, create: { key: "offersLive", value }, update: { value } });
  revalidatePath("/", "layout");
  redirect(`/admin/posts/${String(form.get("id"))}?offers=${value === "1" ? "live" : "preview"}#offers`);
}
