import Link from "next/link";
import { db } from "@/lib/db";
import { visitorInsights } from "@/lib/insights";
import { PageTitle, Panel, Stat, Badge } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const ROUTINE = "https://claude.ai/code/routines/trig_019CxCi8aEwHGcgmDDpWGhf6";
type Report = { at: string; subject: string; html: string };

function Rows({ rows, empty = "Nothing yet." }: { rows: [string, string | number][]; empty?: string }) {
  if (!rows.length) return <p className="font-mono text-xs text-terminal-dim">{empty}</p>;
  return (
    <table className="term-table"><tbody>
      {rows.map(([k, v], i) => <tr key={k + i}><td className="max-w-md truncate text-slate-100" title={k}>{k}</td><td className="text-right tabular-nums">{v}</td></tr>)}
    </tbody></table>
  );
}

/** The daily visitor-insights report written by the Claude routine (latest and past days), and the live numbers behind it. */
export default async function Insights({ searchParams }: { searchParams: Promise<{ day?: string; hours?: string }> }) {
  const sp = await searchParams;
  const hours = [24, 168].includes(Number(sp.hours)) ? Number(sp.hours) : 24;
  const [d, saved] = await Promise.all([
    visitorInsights(hours),
    db.setting.findMany({ where: { key: { startsWith: "insights:" } }, select: { key: true, value: true } }),
  ]);
  const reports = saved
    .filter((s) => /^insights:\d{4}-\d{2}-\d{2}$/.test(s.key))
    .map((s) => ({ day: s.key.slice(9), ...(JSON.parse(s.value) as Report) }))
    .sort((a, b) => b.day.localeCompare(a.day));
  const last = saved.find((s) => s.key === "insights:last");
  const latest = last ? (JSON.parse(last.value) as Report) : null;
  const shown = (sp.day && reports.find((r) => r.day === sp.day)) || (latest ? { day: latest.at.slice(0, 10), ...latest } : null);

  const t = d.totals;
  const s = d.signup;
  const tab = (h: number, label: string) => (
    <Link href={`?hours=${h}${sp.day ? `&day=${sp.day}` : ""}`} className={`border px-2 py-1 font-mono text-[11px] uppercase tracking-widest ${h === hours ? "border-terminal-amber text-terminal-amber" : "border-terminal-line text-slate-400 hover:text-white"}`}>{label}</Link>
  );

  return (
    <div className="space-y-6">
      <PageTitle title="Visitor insights" sub="What visitors look for, what fails, why they don't sign up, where they leave. Emailed daily at 8am ET by a Claude routine.">
        <a href={ROUTINE} target="_blank" rel="noreferrer" className="border border-terminal-line px-2 py-1 font-mono text-[11px] uppercase tracking-widest text-slate-400 hover:text-white">Routine ↗</a>
      </PageTitle>

      <Panel
        title={shown ? `Report · ${shown.day}` : "Report"}
        right={reports.length > 1 && (
          <div className="flex flex-wrap gap-1">
            {reports.slice(0, 14).map((r) => (
              <Link key={r.day} href={`?day=${r.day}&hours=${hours}`} className={`font-mono text-[10px] ${r.day === shown?.day ? "text-terminal-amber" : "text-slate-400 hover:text-white"}`}>{r.day.slice(5)}</Link>
            ))}
          </div>
        )}
      >
        {shown ? (
          <>
            <p className="mb-3 font-mono text-xs text-slate-200">{shown.subject}</p>
            {/* The routine's HTML is shown in a sandboxed frame: no scripts, no access to the admin page. */}
            <iframe sandbox="" srcDoc={`<body style="margin:16px;font-family:Georgia,serif;color:#111;background:#fff">${shown.html}</body>`} title="Visitor insights report" className="h-[640px] w-full bg-white" />
          </>
        ) : (
          <p className="font-mono text-xs text-terminal-dim">No report yet. The first one arrives at 8am ET after the routine has SOCIAL_SECRET in its environment.</p>
        )}
      </Panel>

      <div className="flex flex-wrap items-center gap-2"><span className="term-label">Live numbers</span>{tab(24, "Last 24h")}{tab(168, "Last 7 days")}
        <span className="font-mono text-[11px] text-terminal-dim" title={d.likelyAutomated.byPage.map((p) => `${p.path}: ${p.visits}`).join("\n")}>· {d.likelyAutomated.visits} likely automated visits left out (one page, no referrer, no time on page)</span>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Visitors" value={String(t.visitors)} sub={`${t.newVisitors} new`} />
        <Stat label="Visits" value={String(t.visits)} sub={`${t.pagesPerVisit} pages/visit`} />
        <Stat label="Bounce" value={`${t.bounceRatePct}%`} sub="one page only" />
        <Stat label="Median time" value={`${t.medianSecondsOnPage}s`} sub="per page" />
        <Stat label="Reached signup" value={String(s.visitsThatReachedSigninMembershipOrStore)} sub={`${s.ofThoseSignedUp} signed up`} />
        <Stat label="New members" value={String(s.newMembers)} sub={`${s.newNewsletterSubscribers} newsletter · ${s.newPaidSubscriptions} paid`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Looking for: searches">
          <Rows rows={d.lookingFor.searches.map((q) => [q.q, `${q.times}× · ${q.results} results`])} empty="No searches (recorded since Nov 29)." />
        </Panel>
        <Panel title="Failed" right={<Badge tone="down">{d.failures.searchesWithNoResult + d.failures.notFoundPages.length}</Badge>}>
          <Rows rows={[...d.lookingFor.searchesWithNoResult.map((q) => [`search “${q.q}” → no result`, `${q.times}×`] as [string, string]), ...d.failures.notFoundPages.map((p) => [`404 ${p.path}`, p.n] as [string, number])]} empty="No empty searches or missing pages." />
          <p className="term-label mb-1 mt-4">Left within 10 seconds</p>
          <Rows rows={d.leaving.leftWithinTenSeconds.map((p) => [p.page, p.n])} />
        </Panel>
        <Panel title="Where they leave">
          <Rows rows={d.leaving.exitPages.slice(0, 15).map((p) => [p.page, `${p.exits} · ${p.exitRatePct}%`])} />
        </Panel>
        <Panel title="Where they land">
          <Rows rows={d.arrivals.landingPages.slice(0, 15).map((p) => [p.page, `${p.visits} · ${p.bounceRatePct}% bounce`])} />
        </Panel>
        <Panel title="Why no signup: abandoned signup visits">
          <p className="term-label mb-1">Page before sign-in / membership / store</p>
          <Rows rows={s.pageBeforeSignupPage.map((p) => [p.page, p.n])} />
          <p className="term-label mb-1 mt-4">Visits that reached it and left</p>
          {s.abandonedSignupVisits.length ? (
            <ul className="space-y-1 font-mono text-[11px] text-slate-300">{s.abandonedSignupVisits.map((v, i) => <li key={i} className="break-words">{v}</li>)}</ul>
          ) : <p className="font-mono text-xs text-terminal-dim">None.</p>}
        </Panel>
        <Panel title="Sources">
          <Rows rows={d.arrivals.sources.map((x) => [x.source, `${x.visits} · ${x.bounceRatePct}% bounce`])} />
          <p className="term-label mb-1 mt-4">Clicks</p>
          <Rows rows={d.lookingFor.clicks.slice(0, 10).map((c) => [c.click, c.n])} />
        </Panel>
      </div>

      <Panel title="Last 7 days">
        <Rows rows={d.lastSevenDays.map((x) => [x.day, `${x.visitors} visitors · ${x.visits} visits · ${x.newMembers} new members`])} />
      </Panel>
    </div>
  );
}
