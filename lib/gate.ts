import "server-only";
import { headers } from "next/headers";
import { getUser } from "./auth";
import { BOT_UA } from "./seo";

/**
 * Free sign-in wall: signed-out readers see the first half of a story (or of the books and glossary lists) and a blurred
 * preview of the rest, with a "free, just sign in" card. Search engines get everything, marked as registration-walled
 * (isAccessibleForFree: false on the ".signin-gated" part), which is how Google asks sites with a sign-in wall to do it.
 */
export async function readerGate() {
  const [user, h] = await Promise.all([getUser(), headers()]);
  const ua = h.get("user-agent") ?? "";
  // Same test as the page-view beacon: real browsers that mention an app name (e.g. "Claude/… Chrome/…") are readers, not crawlers.
  const realBrowser = /Mozilla\/5\.0 .*(Chrome|Safari|Firefox)\/[\d.]+/.test(ua) && !/bot\b|crawler|spider/i.test(ua);
  const crawler = BOT_UA.test(ua) && !realBrowser;
  return { user, gated: !user, crawler };
}

/** Split markdown at the paragraph closest to half its words (never inside a block). */
export function halveMarkdown(md: string): [string, string] {
  const blocks = md.split(/\n{2,}/);
  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const total = words(md);
  let sum = 0;
  let cut = blocks.length;
  for (let i = 0; i < blocks.length; i++) {
    sum += words(blocks[i]);
    if (sum >= total / 2) { cut = i + 1; break; }
  }
  // Keep a heading with the paragraph after it.
  while (cut > 1 && /^#{1,6}\s/.test(blocks[cut - 1])) cut--;
  return [blocks.slice(0, cut).join("\n\n"), blocks.slice(cut).join("\n\n")];
}

/** The first ~n words of markdown, for the blurred preview (only this much of the hidden half is sent to the browser). */
export function teaserOf(md: string, n = 90) {
  const out: string[] = [];
  let count = 0;
  for (const b of md.split(/\n{2,}/)) {
    if (count >= n) break;
    out.push(b);
    count += b.split(/\s+/).length;
  }
  return out.join("\n\n");
}
