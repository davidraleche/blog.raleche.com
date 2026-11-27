// Langflow (visual AI flows) for the newsletter. Two Cloud Run services share one Langflow database:
//   langflow      the editor, behind Google's sign-in gate (IAP), for people (LANGFLOW_EDITOR_URL)
//   langflow-api  the API door, open only to raleche.com's service account (LANGFLOW_URL)
// raleche.com calls langflow-api with a Langflow API key (x-api-key) plus a Google ID token in
// X-Serverless-Authorization (Langflow reads the plain Authorization header as its own login). Settings and the run history live in the Setting table. No server-only imports: the newsletter
// job (scripts/send-weekly.ts) uses this too.
import type { PrismaClient } from "@prisma/client";

export type LangflowSettings = { flowId: string; flowName: string; enabled: boolean };
export type LangflowRun = { at: string; flowId: string; flowName: string; source: "admin" | "briefing"; ok: boolean; ms: number; output: string; error?: string };
export type LangflowFlow = { id: string; name: string; description: string; updatedAt: string | null };

const SETTINGS_KEY = "langflow";
const RUNS_KEY = "langflowRuns";
const KEEP_RUNS = 30;

const base = () => (process.env.LANGFLOW_URL || "").trim().replace(/\/$/, "");
/** The editor's web address (the custom domain if there is one, else the Cloud Run address). */
export const langflowEditorUrl = () => (process.env.LANGFLOW_EDITOR_URL || base()).trim().replace(/\/$/, "");
export const langflowConfigured = () => !!(base() && process.env.LANGFLOW_API_KEY);

export async function getLangflowSettings(db: PrismaClient): Promise<LangflowSettings> {
  const row = await db.setting.findUnique({ where: { key: SETTINGS_KEY } });
  return { flowId: "", flowName: "", enabled: false, ...(row ? (JSON.parse(row.value) as Partial<LangflowSettings>) : {}) };
}
export async function saveLangflowSettings(db: PrismaClient, s: LangflowSettings) {
  const value = JSON.stringify(s);
  await db.setting.upsert({ where: { key: SETTINGS_KEY }, create: { key: SETTINGS_KEY, value }, update: { value } });
}
export async function langflowRuns(db: PrismaClient): Promise<LangflowRun[]> {
  const row = await db.setting.findUnique({ where: { key: RUNS_KEY } });
  return row ? (JSON.parse(row.value) as LangflowRun[]) : [];
}
async function logRun(db: PrismaClient, run: LangflowRun) {
  const runs = [run, ...(await langflowRuns(db))].slice(0, KEEP_RUNS);
  const value = JSON.stringify(runs);
  await db.setting.upsert({ where: { key: RUNS_KEY }, create: { key: RUNS_KEY, value }, update: { value } });
}

/** A Google ID token for the langflow-api service, from the Cloud Run metadata server (none locally). */
async function idToken() {
  const audience = (process.env.LANGFLOW_AUDIENCE || base()).trim();
  try {
    const r = await fetch(`http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=${encodeURIComponent(audience)}`, { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(3000) });
    if (r.ok) return (await r.text()).trim();
  } catch {}
  return process.env.LANGFLOW_ID_TOKEN || ""; // local testing: `gcloud auth print-identity-token`
}

async function call(path: string, init: RequestInit & { timeoutMs?: number } = {}) {
  if (!langflowConfigured()) throw new Error("Langflow is not configured (LANGFLOW_URL and LANGFLOW_API_KEY)");
  const token = await idToken();
  const headers: Record<string, string> = { "x-api-key": process.env.LANGFLOW_API_KEY!, "Content-Type": "application/json", Accept: "application/json" };
  if (token) headers["X-Serverless-Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${base()}${path}`, { ...init, headers, cache: "no-store", signal: AbortSignal.timeout(init.timeoutMs ?? 30_000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`Langflow ${res.status}: ${text.replace(/\s+/g, " ").slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

/** The flows in Langflow (examples and components left out). */
export async function listFlows(): Promise<LangflowFlow[]> {
  const j = await call("/api/v1/flows/?remove_example_flows=true&components_only=false&get_all=true&header_flows=true", { timeoutMs: 90_000 });
  const rows = (Array.isArray(j) ? j : (j?.items ?? [])) as { id: string; name: string; description?: string; updated_at?: string; is_component?: boolean }[];
  return rows.filter((f) => !f.is_component).map((f) => ({ id: f.id, name: f.name, description: f.description ?? "", updatedAt: f.updated_at ?? null }));
}

/** The text a flow answered: the first chat message in its outputs. */
function outputText(j: unknown): string {
  const outs = (j as { outputs?: { outputs?: { results?: { message?: { text?: string; data?: { text?: string } } }; outputs?: { message?: { message?: string } } }[] }[] })?.outputs ?? [];
  for (const o of outs) {
    for (const r of o.outputs ?? []) {
      const t = r.results?.message?.text ?? r.results?.message?.data?.text ?? r.outputs?.message?.message;
      if (typeof t === "string" && t.trim()) return t.trim();
    }
  }
  return "";
}

/** Run a flow with a text input and return its answer. Every run is recorded for the admin page. */
export async function runFlow(db: PrismaClient, flow: { id: string; name: string }, input: string, source: LangflowRun["source"]) {
  const t0 = Date.now();
  try {
    // A cold start of the Langflow service takes up to a minute, so runs get a generous limit.
    const j = await call(`/api/v1/run/${encodeURIComponent(flow.id)}?stream=false`, {
      method: "POST",
      body: JSON.stringify({ input_value: input, input_type: "chat", output_type: "chat" }),
      timeoutMs: 180_000,
    });
    const output = outputText(j);
    if (!output) throw new Error("the flow returned no text (does it end with a Chat Output?)");
    await logRun(db, { at: new Date().toISOString(), flowId: flow.id, flowName: flow.name, source, ok: true, ms: Date.now() - t0, output: output.slice(0, 4000) }).catch(() => {});
    return output;
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await logRun(db, { at: new Date().toISOString(), flowId: flow.id, flowName: flow.name, source, ok: false, ms: Date.now() - t0, output: "", error }).catch(() => {});
    throw new Error(error);
  }
}

/** What the briefing sends to the flow: this edition's stories, as plain text the flow can read. */
export function briefingInput(content: { latest: { title: string; dek: string; slug: string }[]; mostRead: { title: string }[]; guests?: string[] }) {
  return [
    "Write a short, warm editor's note (60 to 110 words, plain text, no title, no greeting line, no sign-off) introducing this edition of The IT Raleche's Briefing, a newsletter about interviews with tech leaders. Mention one or two of the new stories by name. Use only the facts below.",
    "",
    "New stories:",
    ...content.latest.map((s) => `- ${s.title}${s.dek ? `: ${s.dek}` : ""}`),
    "",
    "Most read this week:",
    ...content.mostRead.map((s) => `- ${s.title}`),
    content.guests?.length ? `\nGuests: ${content.guests.join(", ")}` : "",
  ].join("\n");
}

/** The editor's note for the briefing from the chosen flow, or "" (then the edition goes out as before). */
export async function briefingIntro(db: PrismaClient, content: Parameters<typeof briefingInput>[0]) {
  if (!langflowConfigured()) return "";
  const s = await getLangflowSettings(db);
  if (!s.enabled || !s.flowId) return "";
  try {
    const text = await runFlow(db, { id: s.flowId, name: s.flowName }, briefingInput(content), "briefing");
    return text.replace(/\r/g, "").slice(0, 1200);
  } catch (e) {
    console.error("[langflow] briefing intro skipped:", e instanceof Error ? e.message : e);
    return "";
  }
}
