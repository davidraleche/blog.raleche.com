"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { loadWeeklyContent } from "@/lib/weekly-newsletter";
import { briefingInput, getLangflowSettings, listFlows, runFlow, saveLangflowSettings } from "@/lib/langflow";

/** Choose the flow that writes the briefing's editor's note, and turn it on or off. */
export async function saveLangflow(form: FormData) {
  await requireAdmin();
  const flowId = String(form.get("flowId") ?? "");
  const flows = flowId ? await listFlows().catch(() => []) : [];
  const flow = flows.find((f) => f.id === flowId);
  const current = await getLangflowSettings(db);
  await saveLangflowSettings(db, { flowId, flowName: flow?.name ?? (flowId === current.flowId ? current.flowName : ""), enabled: form.get("enabled") === "on" && !!flowId });
  redirect("/admin/langflow?msg=saved");
}

/** Run a flow now with this week's briefing input, to see what it would write. */
export async function runLangflowNow(form: FormData) {
  await requireAdmin();
  const id = String(form.get("flowId") ?? "");
  const name = String(form.get("flowName") ?? "");
  if (!id) redirect("/admin/langflow?msg=pick");
  let msg = "ran";
  try {
    await runFlow(db, { id, name }, briefingInput(await loadWeeklyContent(db)), "admin");
  } catch {
    msg = "failed";
  }
  redirect(`/admin/langflow?msg=${msg}`);
}
