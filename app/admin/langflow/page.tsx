import { db } from "@/lib/db";
import { PageTitle, Badge, Stat } from "@/components/admin/ui";
import { TASKS, getLangflowSettings, langflowConfigured, langflowEditorUrl, langflowRuns, listFlows, type LangflowFlow, type LangflowTask } from "@/lib/langflow";
import { runLangflowNow, saveLangflow, sendFlowTest } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Langflow" };

const TASK_INFO: Record<LangflowTask, { title: string; short: string; text: string }> = {
  note: {
    title: "Editor's note",
    short: "note",
    text: "The flow gets this edition's stories and writes a short note that opens the email as \"From the editor\", translated for each reader. If it is off or fails, the email goes out without the note.",
  },
  subject: {
    title: "Subject line",
    short: "subject",
    text: "The flow gets this edition's stories and writes the words in the middle of the subject: \"The IT Raleche's Briefing — <its words> 11/27/26\" (3 to 8 words, translated for each reader). If it is off, fails or answers something too long, the subject names the guests as before.",
  },
  picks: {
    title: "Story picks",
    short: "picks",
    text: "The flow gets the 12 newest stories with their reads and answers with the numbers of the 5 that lead the email under \"The latest\", best first. If it is off, fails or answers fewer than 3 valid numbers, the 5 newest stories lead as before.",
  },
  quotesNote: {
    title: "Quotes & quiz · editor's note",
    short: "quotes note",
    text: "Sunday, Tuesday and Thursday email. The flow gets this edition's quotes and quizzes and writes a short note that opens the email as \"From the editor\", translated for each reader. If it is off or fails, the email goes out without it.",
  },
  quotesSubject: {
    title: "Quotes & quiz · subject line",
    short: "quotes subject",
    text: "The flow writes the words in the middle of \"The IT Raleche's Quotes & Quiz — <its words> 11/27/26\". If it is off, fails or answers something too long, the subject names the guests as before.",
  },
};

const MSG: Record<string, string> = {
  saved: "Saved.",
  ran: "Flow ran (nothing was sent): its answer is at the top of Recent runs.",
  failed: "The flow failed: the error is at the top of Recent runs.",
  pick: "Pick a flow first.",
  tested: "Test sent to your email only, with just that flow in it. The flow's answer is also at the top of Recent runs.",
  noemail: "Your admin account has no email address to send the test to.",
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
  const onCount = TASKS.filter((t) => settings[t].enabled).length;
  const usedFor = (id: string) => TASKS.filter((t) => settings[t].flowId === id);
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
        <Stat label="Briefing tasks on" value={`${onCount} of ${TASKS.length}`} sub={TASKS.filter((t) => settings[t].enabled).map((t) => TASK_INFO[t].short).join(", ") || undefined} />
        <Stat label="Last briefing run" value={last ? new Date(last.at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "-"} sub={last ? (last.ok ? "ok" : "failed") : undefined} />
        <Stat label="Success (last 30)" value={runs.length ? `${okRate}%` : "-"} />
      </div>

      <p className="mb-3 text-sm text-slate-300">
        Before each newsletter (the briefing on Monday, Wednesday and Friday; Quotes &amp; quiz on Sunday, Tuesday and Thursday), raleche.com asks the chosen flows for help. Each flow should take a chat input and end with a Chat Output; the instructions come with the input, so one general flow (for example from the &quot;Basic Prompting&quot; template) can do all three. Sending, timing, translation and unsubscribe stay in raleche.com, and anything a flow can&apos;t do in time is left as before. &quot;Try it&quot; runs the selected flow and shows its answer here; &quot;Send test to me&quot; emails only you the whole newsletter with just that flow in it, even while it is off for everyone else.
      </p>
      <div className="mb-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TASKS.map((task) => {
          const s = settings[task];
          const info = TASK_INFO[task];
          return (
            <section key={task} id={task} className="term-panel scroll-mt-20 p-4">
              <p className="term-label text-terminal-amber">{info.title} {s.enabled ? <Badge tone="up">on</Badge> : <Badge tone="dim">off</Badge>}</p>
              <p className="mt-1 text-xs text-slate-300">{info.text}</p>
              <form action={saveLangflow} className="mt-3 flex flex-col gap-2">
                <input type="hidden" name="task" value={task} />
                <select name="flowId" defaultValue={s.flowId} className="term-input">
                  <option value="">No flow</option>
                  {flows.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  {s.flowId && !flows.some((f) => f.id === s.flowId) && <option value={s.flowId}>{s.flowName || s.flowId} (not listed)</option>}
                </select>
                <label className="flex items-center gap-2 font-mono text-xs text-slate-300"><input type="checkbox" name="enabled" defaultChecked={s.enabled} /> use it in the newsletter</label>
                <div className="flex flex-wrap gap-2">
                  <button className="term-btn">Save</button>
                  <button formAction={runLangflowNow} className="term-btn-ghost">Try it</button>
                  <button formAction={sendFlowTest} className="term-btn-ghost">Send test to me</button>
                </div>
              </form>
            </section>
          );
        })}
      </div>

      <section className="term-panel mb-4">
        <div className="border-b border-terminal-line px-4 py-2 term-label">Flows</div>
        {!configured && <p className="p-4 text-sm text-slate-400">Once Langflow is connected, its flows show up here.</p>}
        {configured && !error && !flows.length && <p className="p-4 text-sm text-slate-400">No flows yet. Open the editor and create one (for example from the &quot;Basic Prompting&quot; template).</p>}
        {flows.map((f) => (
          <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-terminal-line/60 px-4 py-3 last:border-0">
            <div className="min-w-0">
              <p className="font-mono text-sm text-white">{f.name} {usedFor(f.id).map((t) => <Badge key={t} tone={settings[t].enabled ? "up" : "dim"}>{TASK_INFO[t].short}{settings[t].enabled ? "" : ", off"}</Badge>)}</p>
              {f.description && <p className="mt-0.5 text-xs text-slate-400">{f.description}</p>}
              {f.updatedAt && <p className="mt-0.5 font-mono text-[10px] text-slate-500">updated {new Date(f.updatedAt).toLocaleString("en-US")}</p>}
            </div>
            <div className="flex items-center gap-2">
              {editor && <a href={`${editor}/flow/${f.id}`} target="_blank" rel="noopener" className="term-btn-ghost">Edit ↗</a>}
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
              <span className="text-slate-500">{r.task ? `${TASK_INFO[r.task].short} · ` : ""}{r.source === "briefing" ? "briefing send" : "tried from admin"} · {new Date(r.at).toLocaleString("en-US")} · {(r.ms / 1000).toFixed(1)}s</span>
            </div>
            {r.ok ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{r.output}</p> : <p className="mt-2 font-mono text-xs text-terminal-down">{r.error}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}
