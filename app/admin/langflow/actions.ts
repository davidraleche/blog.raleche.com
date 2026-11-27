"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { loadQuotesContent, loadStoryCandidates, loadWeeklyContent } from "@/lib/weekly-newsletter";
import { TASKS, briefingInput, quotesNoteInput, quotesSubjectInput, getLangflowSettings, listFlows, picksInput, runFlow, saveLangflowSettings, subjectInput, type LangflowTask } from "@/lib/langflow";

const taskOf = (form: FormData): LangflowTask => {
  const t = String(form.get("task") ?? "");
  return (TASKS as readonly string[]).includes(t) ? (t as LangflowTask) : "note";
};

/** Choose the flow for one briefing task (note, subject or picks) and turn it on or off. */
export async function saveLangflow(form: FormData) {
  await requireAdmin();
  const task = taskOf(form);
  const flowId = String(form.get("flowId") ?? "");
  const flows = flowId ? await listFlows().catch(() => []) : [];
  const settings = await getLangflowSettings(db);
  const current = settings[task];
  const flowName = flows.find((f) => f.id === flowId)?.name ?? (flowId === current.flowId ? current.flowName : "");
  await saveLangflowSettings(db, { ...settings, [task]: { flowId, flowName, enabled: form.get("enabled") === "on" && !!flowId } });
  redirect(`/admin/langflow?msg=saved#${task}`);
}

/** Run the selected flow now with this week's input for that task, to see what it would answer. Nothing is sent. */
export async function runLangflowNow(form: FormData) {
  await requireAdmin();
  const task = taskOf(form);
  const id = String(form.get("flowId") ?? "");
  if (!id) redirect(`/admin/langflow?msg=pick#${task}`);
  const name = (await listFlows().catch(() => [])).find((f) => f.id === id)?.name ?? "";
  let msg = "ran";
  try {
    let input: string;
    if (task === "quotesNote" || task === "quotesSubject") {
      const quotes = await loadQuotesContent(db);
      input = task === "quotesNote" ? quotesNoteInput(quotes) : quotesSubjectInput(quotes);
    } else {
      const content = await loadWeeklyContent(db);
      input = task === "picks" ? picksInput(await loadStoryCandidates(db), content.latest.length || 5) : task === "subject" ? subjectInput(content) : briefingInput(content);
    }
    await runFlow(db, { id, name }, input, "admin", task);
  } catch {
    msg = "failed";
  }
  redirect(`/admin/langflow?msg=${msg}`);
}
