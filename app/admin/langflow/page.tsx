import { db } from "@/lib/db";
import { PageTitle, Badge, Stat } from "@/components/admin/ui";
import { getLangflowSettings, langflowConfigured, langflowEditorUrl, langflowRuns, listFlows, type LangflowFlow } from "@/lib/langflow";
import { runLangflowNow, saveLangflow } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Langflow" };

const MSG: Record<string, string> = {
  saved: "Saved.",
  ran: "Flow ran: its answer is at the top of Recent runs.",
  failed: "The flow failed: the error is at the top of Recent runs.",
  pick: "Pick a flow first.",
};

/** Admin-only (the admin layout checks the session): Langflow flows, which one writes the briefing's note, recent runs. */
export default async function LangflowAdmin({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const configured = langflowConfigured();
  const [settings, runs] = await Promise.all([getLangflowSettings(db), langflowRuns(db)]);
  let flows: LangflowFlow[] = [];
  let error = "";
  if (configured) {
    try {
      flows = await listFlows();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
  const editor = langflowEditorUrl();
  const last = runs.find((r) => r.source === "briefing");
  const okRate = runs.length ? Math.round((100 * runs.filter((r) => r.ok).length) / runs.length) : 0;

  return (
    <div>
      <PageTitle title="Langflow" sub={configured ? (error ? "Langflow is set up but didn't answer" : "Connected · flows run on the langflow Cloud Run service") : "Not connected yet: LANGFLOW_URL and LANGFLOW_API_KEY are missing"}>
        {editor && <a href={editor} target="_blank" rel="noopener" className="term-btn">Open editor ↗</a>}
      </PageTitle>
      {msg && MSG[msg] && <p className="mb-4 font-mono text-xs text-terminal-up">{MSG[msg]}</p>}
      {error && <p className="term-panel mb-4 border-terminal-down p-3 font-mono text-xs text-terminal-down">{error}<br /><span className="text-slate-400">Langflow switches off when unused: the first request after a while can take up to a minute. Reload to try again.</span></p>}

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Flows" value={configured && !error ? String(flows.length) : "-"} />
        <Stat label="Briefing note" value={settings.enabled ? "On" : "Off"} sub={settings.flowName || undefined} />
        <Stat label="Last briefing run" value={last ? new Date(last.at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "-"} sub={last ? (last.ok ? "ok" : "failed") : undefined} />
        <Stat label="Success (last 30)" value={runs.length ? `${okRate}%` : "-"} />
      </div>

      <section className="term-panel mb-4 p-4">
        <p className="term-label text-terminal-amber">Briefing editor&apos;s note</p>
        <p className="mt-1 text-sm text-slate-300">
          Before each Monday, Wednesday and Friday briefing, raleche.com sends this edition&apos;s stories to the chosen flow and puts its answer at the top of the email as &quot;From the editor&quot;, translated for each reader. If the flow is slow or fails, the briefing goes out without the note. The flow should take a chat input and end with a Chat Output.
        </p>
        <form action={saveLangflow} className="mt-3 flex flex-wrap items-center gap-3">
          <select name="flowId" defaultValue={settings.flowId} className="term-input w-auto min-w-[16rem]">
            <option value="">No flow</option>
            {flows.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            {settings.flowId && !flows.some((f) => f.id === settings.flowId) && <option value={settings.flowId}>{settings.flowName || settings.flowId} (not listed)</option>}
          </select>
          <label className="flex items-center gap-2 font-mono text-xs text-slate-300"><input type="checkbox" name="enabled" defaultChecked={settings.enabled} /> use it in the briefing</label>
          <button className="term-btn">Save</button>
        </form>
      </section>

      <section className="term-panel mb-4">
        <div className="border-b border-terminal-line px-4 py-2 term-label">Flows</div>
        {!configured && <p className="p-4 text-sm text-slate-400">Once Langflow is connected, its flows show up here.</p>}
        {configured && !error && !flows.length && <p className="p-4 text-sm text-slate-400">No flows yet. Open the editor and create one (for example from the &quot;Basic Prompting&quot; template).</p>}
        {flows.map((f) => (
          <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-terminal-line/60 px-4 py-3 last:border-0">
            <div className="min-w-0">
              <p className="font-mono text-sm text-white">{f.name} {f.id === settings.flowId && <Badge tone={settings.enabled ? "up" : "dim"}>{settings.enabled ? "briefing" : "chosen, off"}</Badge>}</p>
              {f.description && <p className="mt-0.5 text-xs text-slate-400">{f.description}</p>}
              {f.updatedAt && <p className="mt-0.5 font-mono text-[10px] text-slate-500">updated {new Date(f.updatedAt).toLocaleString("en-US")}</p>}
            </div>
            <div className="flex items-center gap-2">
              {editor && <a href={`${editor}/flow/${f.id}`} target="_blank" rel="noopener" className="term-btn-ghost">Edit ↗</a>}
              <form action={runLangflowNow}>
                <input type="hidden" name="flowId" value={f.id} />
                <input type="hidden" name="flowName" value={f.name} />
                <button className="term-btn-ghost">Run now</button>
              </form>
            </div>
          </div>
        ))}
      </section>

      <section className="term-panel">
        <div className="border-b border-terminal-line px-4 py-2 term-label">Recent runs</div>
        {!runs.length && <p className="p-4 text-sm text-slate-400">No runs yet.</p>}
        {runs.map((r, i) => (
          <div key={i} className="border-b border-terminal-line/60 px-4 py-3 last:border-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <Badge tone={r.ok ? "up" : "down"}>{r.ok ? "ok" : "failed"}</Badge>
              <span className="text-white">{r.flowName || r.flowId}</span>
              <span className="text-slate-500">{r.source === "briefing" ? "briefing send" : "run from admin"} · {new Date(r.at).toLocaleString("en-US")} · {(r.ms / 1000).toFixed(1)}s</span>
            </div>
            {r.ok ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{r.output}</p> : <p className="mt-2 font-mono text-xs text-terminal-down">{r.error}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}
