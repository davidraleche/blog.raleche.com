import Link from "next/link";
import { db } from "@/lib/db";
import { PageTitle } from "@/components/admin/ui";
import { countryLabel } from "@/lib/geo";
import { visitorName } from "@/lib/visitor-name";
import { introOption, INTRO_OPTIONS } from "@/lib/intro-options";

export const dynamic = "force-dynamic";

const time = (d: Date) => d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });

/** People who told the homepage welcome guide their name, with their IP and what they were looking for. */
export default async function Names() {
  const rows = await db.visitorIntro.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  const picked = INTRO_OPTIONS.map((o) => [o.label, rows.filter((r) => r.interest === o.key).length] as const);
  const noPick = rows.filter((r) => !r.interest).length;
  // The account each name was tied to when that browser signed up or signed in.
  const ids = [...new Set(rows.map((r) => r.userId).filter(Boolean))] as string[];
  const users = new Map((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, email: true, name: true } })).map((u) => [u.id, u]));
  const joined = rows.filter((r) => r.userId).length;

  return (
    <div>
      <PageTitle title="Names" sub="Visitors who typed their name into the homepage guide, newest first (Los Angeles time). Account shows who they became once that browser signed up or signed in." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-9">
        <div className="term-panel p-3"><p className="font-mono text-[10px] uppercase tracking-widest text-terminal-dim">Names</p><p className="text-2xl tabular-nums text-white">{rows.length}</p></div>
        {picked.map(([label, n]) => (
          <div key={label} className="term-panel p-3"><p className="truncate font-mono text-[10px] uppercase tracking-widest text-terminal-dim">{label}</p><p className="text-2xl tabular-nums text-white">{n}</p></div>
        ))}
        <div className="term-panel p-3"><p className="font-mono text-[10px] uppercase tracking-widest text-terminal-dim">No pick</p><p className="text-2xl tabular-nums text-white">{noPick}</p></div>
        <div className="term-panel p-3"><p className="font-mono text-[10px] uppercase tracking-widest text-terminal-dim">Signed up</p><p className="text-2xl tabular-nums text-terminal-up">{joined}</p></div>
      </div>

      <div className="term-panel overflow-x-auto">
        <table className="term-table">
          <thead><tr><th>Name</th><th>Account</th><th>Looking for</th><th>IP</th><th>Country</th><th>Visitor</th><th>When</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="text-terminal-dim">No names yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap font-semibold text-white">{r.name}</td>
                <td className="whitespace-nowrap">{(() => {
                  const u = r.userId ? users.get(r.userId) : null;
                  return u ? <Link href={`/admin/members?q=${encodeURIComponent(u.email ?? u.name ?? "")}`} className="text-terminal-up hover:text-terminal-amber">{u.email ?? u.name ?? "member"} →</Link> : <span className="text-terminal-dim">not yet</span>;
                })()}</td>
                <td className="whitespace-nowrap">{introOption(r.interest)?.label ?? <span className="text-terminal-dim">—</span>}</td>
                <td className="whitespace-nowrap tabular-nums">{r.ip ?? "—"}</td>
                <td className="whitespace-nowrap">{countryLabel(r.country)}</td>
                <td className="whitespace-nowrap"><Link href={`/admin/visitors?visitor=${encodeURIComponent(r.visitorId)}&days=90`} className="text-slate-100 hover:text-terminal-amber">{visitorName(r.visitorId)} →</Link></td>
                <td className="whitespace-nowrap">{time(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
