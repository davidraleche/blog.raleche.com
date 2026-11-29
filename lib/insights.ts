import "server-only";
import { db } from "./db";
import { visitorName } from "./visitor-name";

/**
 * Raw material for the daily visitor-insights report: what visitors looked for, where they came from,
 * where they left, what failed (searches with no result, missing pages, quick exits) and how close they got to signing up.
 * A Claude cloud routine reads this (GET /api/insights), writes the analysis, then emails it (POST /api/insights).
 * Admins are never tracked, so their visits are not in here.
 */
const H = 36e5;
const top = <T,>(m: Map<string, T>, n: number, by: (v: T) => number) => [...m.entries()].sort((a, b) => by(b[1]) - by(a[1])).slice(0, n);
const bump = (m: Map<string, number>, k: string, n = 1) => m.set(k, (m.get(k) ?? 0) + n);
const SIGNUP_PATHS = /^\/(signin|membership|store)(\/|$)/;
const NOT_FOUND = /\b404\b|could not be found|not found/i;

export async function visitorInsights(hours = 24) {
  const end = new Date();
  const start = new Date(end.getTime() - hours * H);
  const weekStart = new Date(end.getTime() - 7 * 24 * H);

  const [allViews, events, newUsers, newSubscribers, activities, newSubs, weekViews, weekUsers] = await Promise.all([
    db.pageView.findMany({
      where: { createdAt: { gte: start, lt: end } },
      orderBy: { createdAt: "asc" },
      select: { visitorId: true, sessionId: true, userId: true, path: true, title: true, source: true, referrer: true, campaign: true, landing: true, country: true, seconds: true, createdAt: true },
    }),
    db.visitorEvent.findMany({ where: { createdAt: { gte: start, lt: end } }, orderBy: { createdAt: "asc" }, select: { sessionId: true, kind: true, path: true, detail: true, correct: true } }),
    db.user.findMany({ where: { createdAt: { gte: start, lt: end }, role: { not: "ADMIN" } }, select: { id: true, createdAt: true } }),
    db.subscriber.findMany({ where: { createdAt: { gte: start, lt: end } }, select: { source: true, status: true } }),
    db.activity.groupBy({ by: ["kind"], where: { createdAt: { gte: start, lt: end } }, _count: true }),
    db.subscription.count({ where: { createdAt: { gte: start, lt: end } } }),
    db.pageView.findMany({ where: { createdAt: { gte: weekStart, lt: end } }, select: { visitorId: true, sessionId: true, createdAt: true } }),
    db.user.findMany({ where: { createdAt: { gte: weekStart, lt: end }, role: { not: "ADMIN" } }, select: { createdAt: true } }),
  ]);

  // Visits that look automated (link scanners, headless browsers): a single page, opened directly with no referrer
  // or source, and no time reported when leaving. Counted apart so they don't distort what real readers do.
  const bySession = new Map<string, typeof allViews>();
  for (const v of allViews) (bySession.get(v.sessionId) ?? bySession.set(v.sessionId, []).get(v.sessionId)!).push(v);
  const automated = new Map<string, number>();
  for (const [, ss] of bySession) {
    const v = ss[0];
    if (ss.length === 1 && v.seconds === 0 && !v.referrer && !v.source && !v.userId) automated.set(v.path, (automated.get(v.path) ?? 0) + 1);
  }
  const autoSessions = new Set([...bySession].filter(([, ss]) => ss.length === 1 && ss[0].seconds === 0 && !ss[0].referrer && !ss[0].source && !ss[0].userId).map(([id]) => id));
  const views = allViews.filter((v) => !autoSessions.has(v.sessionId));

  // A readable name for each path (the page title seen most recently).
  const titles = new Map<string, string>();
  for (const v of views) if (v.title) titles.set(v.path, v.title.replace(/\s*[|·–-]\s*RALECHE.*$/i, "").slice(0, 90));
  const label = (p: string) => (titles.get(p) ? `${p} (${titles.get(p)})` : p);

  // Visits (sessions), in order.
  const sessions = new Map<string, typeof views>();
  for (const v of views) (sessions.get(v.sessionId) ?? sessions.set(v.sessionId, []).get(v.sessionId)!).push(v);
  const visitors = new Set(views.map((v) => v.visitorId));
  const returning = new Set(
    (await db.pageView.findMany({ where: { visitorId: { in: [...visitors] }, createdAt: { lt: start } }, distinct: ["visitorId"], select: { visitorId: true } })).map((r) => r.visitorId),
  );
  const newUserIds = new Set(newUsers.map((u) => u.id));

  const landing = new Map<string, { visits: number; bounces: number; seconds: number }>();
  const exits = new Map<string, number>();
  const viewsByPath = new Map<string, number>();
  const sources = new Map<string, { visits: number; bounces: number; pages: number }>();
  const campaigns = new Map<string, number>();
  const countries = new Map<string, number>();
  const quickExits = new Map<string, number>();
  const notFound = new Map<string, number>();
  const beforeSignin = new Map<string, number>();
  let bounces = 0;
  let reachedSignupPage = 0;
  let reachedAndSignedUp = 0;
  const signupJourneys: string[] = [];
  const abandonedSignup: string[] = [];

  for (const v of views) {
    bump(viewsByPath, v.path);
    if (NOT_FOUND.test(v.title)) bump(notFound, v.path);
  }
  for (const [, s] of sessions) {
    const first = s[0];
    const last = s[s.length - 1];
    const bounce = s.length === 1;
    if (bounce) bounces++;
    const l = landing.get(first.path) ?? { visits: 0, bounces: 0, seconds: 0 };
    l.visits++;
    l.bounces += bounce ? 1 : 0;
    l.seconds += first.seconds;
    landing.set(first.path, l);
    bump(exits, last.path);
    if (last.seconds > 0 && last.seconds < 10) bump(quickExits, last.path);
    const src = first.source || first.referrer?.split("/")[0] || "direct / unknown";
    const so = sources.get(src) ?? { visits: 0, bounces: 0, pages: 0 };
    so.visits++;
    so.bounces += bounce ? 1 : 0;
    so.pages += s.length;
    sources.set(src, so);
    if (first.campaign) bump(campaigns, first.campaign);
    bump(countries, first.country || "??");

    const i = s.findIndex((v) => SIGNUP_PATHS.test(v.path));
    if (i >= 0) {
      reachedSignupPage++;
      bump(beforeSignin, i > 0 ? s[i - 1].path : "(arrived directly)");
      const signedUp = s.some((v) => v.userId && newUserIds.has(v.userId));
      const path = s.map((v) => `${v.path}${v.seconds ? ` ${v.seconds}s` : ""}`).join(" → ");
      if (signedUp) {
        reachedAndSignedUp++;
        if (signupJourneys.length < 10) signupJourneys.push(`${src}: ${path}`);
      } else if (abandonedSignup.length < 15) abandonedSignup.push(`${src}: ${path}`);
    }
  }

  // Searches: what people typed, how many results we had.
  const searches = new Map<string, { n: number; results: number }>();
  const eventKinds = new Map<string, number>();
  const clicks = new Map<string, number>();
  for (const e of events) {
    bump(eventKinds, e.kind);
    if (e.kind === "search") {
      const [q, n] = e.detail.split(" → ");
      const k = q.trim().toLowerCase();
      const s = searches.get(k) ?? { n: 0, results: Number(n) || 0 };
      s.n++;
      searches.set(k, s);
    } else if (e.kind === "click") bump(clicks, `${e.detail} (on ${e.path || "?"})`);
  }

  // A sample of full visits, longest first, so the reader can see what people actually did.
  const journeys = [...sessions.values()]
    .filter((s) => s.length >= 2)
    .sort((a, b) => b.length - a.length)
    .slice(0, 20)
    .map((s) => ({
      visitor: visitorName(s[0].visitorId),
      returning: returning.has(s[0].visitorId),
      from: s[0].source || s[0].referrer?.split("/")[0] || "direct",
      country: s[0].country,
      signedIn: s.some((v) => v.userId),
      pages: s.map((v) => `${v.path}${v.seconds ? ` ${v.seconds}s` : ""}`),
    }));

  const sessionCount = sessions.size;
  const secs = views.map((v) => v.seconds).filter((n) => n > 0).sort((a, b) => a - b);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

  // Last 7 days, day by day (UTC), for the trend.
  const days = new Map<string, { visitors: Set<string>; visits: Set<string>; signups: number }>();
  for (let d = 6; d >= 0; d--) days.set(new Date(end.getTime() - d * 24 * H).toISOString().slice(0, 10), { visitors: new Set(), visits: new Set(), signups: 0 });
  for (const v of weekViews) {
    const d = days.get(v.createdAt.toISOString().slice(0, 10));
    d?.visitors.add(v.visitorId);
    d?.visits.add(v.sessionId);
  }
  for (const u of weekUsers) {
    const d = days.get(u.createdAt.toISOString().slice(0, 10));
    if (d) d.signups++;
  }

  return {
    window: { from: start.toISOString(), to: end.toISOString(), hours },
    likelyAutomated: { visits: autoSessions.size, note: "single-page visits opened directly with no referrer and no time on page; left out of every other number here", byPage: top(automated, 10, (n) => n).map(([p, n]) => ({ path: p, visits: n })) },
    totals: {
      visitors: visitors.size,
      newVisitors: visitors.size - [...visitors].filter((v) => returning.has(v)).length,
      returningVisitors: [...visitors].filter((v) => returning.has(v)).length,
      visits: sessionCount,
      pageViews: views.length,
      pagesPerVisit: sessionCount ? +(views.length / sessionCount).toFixed(2) : 0,
      bounceRatePct: pct(bounces, sessionCount),
      medianSecondsOnPage: secs.length ? secs[Math.floor(secs.length / 2)] : 0,
    },
    signup: {
      newMembers: newUsers.length,
      newNewsletterSubscribers: newSubscribers.length,
      newsletterBySource: Object.fromEntries(top(new Map(newSubscribers.map((s) => [s.source, newSubscribers.filter((x) => x.source === s.source).length])), 10, (n) => n)),
      newPaidSubscriptions: newSubs,
      visitsThatReachedSigninMembershipOrStore: reachedSignupPage,
      ofThoseSignedUp: reachedAndSignedUp,
      pageBeforeSignupPage: top(beforeSignin, 10, (n) => n).map(([p, n]) => ({ page: label(p), n })),
      abandonedSignupVisits: abandonedSignup,
      successfulSignupVisits: signupJourneys,
      memberActivity: Object.fromEntries(activities.map((a) => [a.kind, a._count])),
    },
    lookingFor: {
      searches: top(searches, 40, (s) => s.n).map(([q, s]) => ({ q, times: s.n, results: s.results })),
      searchesWithNoResult: top(searches, 40, (s) => s.n).filter(([, s]) => s.results === 0).map(([q, s]) => ({ q, times: s.n })),
      mostViewedPages: top(viewsByPath, 25, (n) => n).map(([p, n]) => ({ page: label(p), views: n })),
      clicks: top(clicks, 25, (n) => n).map(([c, n]) => ({ click: c, n })),
      actions: Object.fromEntries(eventKinds),
    },
    arrivals: {
      sources: top(sources, 15, (s) => s.visits).map(([source, s]) => ({ source, visits: s.visits, bounceRatePct: pct(s.bounces, s.visits), pagesPerVisit: +(s.pages / s.visits).toFixed(1) })),
      campaigns: top(campaigns, 15, (n) => n).map(([campaign, n]) => ({ campaign, visits: n })),
      countries: top(countries, 12, (n) => n).map(([country, n]) => ({ country, visits: n })),
      landingPages: top(landing, 25, (l) => l.visits).map(([p, l]) => ({ page: label(p), visits: l.visits, bounceRatePct: pct(l.bounces, l.visits), avgSeconds: Math.round(l.seconds / l.visits) })),
    },
    leaving: {
      exitPages: top(exits, 25, (n) => n).map(([p, n]) => ({ page: label(p), exits: n, exitRatePct: pct(n, viewsByPath.get(p) ?? n) })),
      leftWithinTenSeconds: top(quickExits, 15, (n) => n).map(([p, n]) => ({ page: label(p), n })),
    },
    failures: {
      notFoundPages: top(notFound, 20, (n) => n).map(([p, n]) => ({ path: p, n })),
      searchesWithNoResult: top(searches, 40, (s) => s.n).filter(([, s]) => s.results === 0).length,
    },
    journeys,
    lastSevenDays: [...days.entries()].map(([day, d]) => ({ day, visitors: d.visitors.size, visits: d.visits.size, newMembers: d.signups })),
  };
}
