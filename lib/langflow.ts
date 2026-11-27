// Langflow (visual AI flows) for the newsletter. Two Cloud Run services share one Langflow database:
//   langflow      the editor, behind Google's sign-in gate (IAP), for people (LANGFLOW_EDITOR_URL)
//   langflow-api  the API door, open only to raleche.com's service account (LANGFLOW_URL)
// raleche.com calls langflow-api with a Langflow API key (x-api-key) plus a Google ID token in
// X-Serverless-Authorization (Langflow reads the plain Authorization header as its own login). Settings and the run history live in the Setting table. No server-only imports: the newsletter
// job (scripts/send-weekly.ts) uses this too.
import type { PrismaClient } from "@prisma/client";

/** What a flow is used for in the briefing: the editor's note, the subject line, or which stories lead. */
export const TASKS = ["note", "subject", "picks", "quotesNote", "quotesSubject"] as const;
export type LangflowTask = (typeof TASKS)[number];
export type TaskSettings = { flowId: string; flowName: string; enabled: boolean };
export type LangflowSettings = Record<LangflowTask, TaskSettings>;
export type LangflowRun = { at: string; flowId: string; flowName: string; source: "admin" | "briefing"; task?: LangflowTask; ok: boolean; ms: number; output: string; error?: string };
export type LangflowFlow = { id: string; name: string; description: string; updatedAt: string | null };

const SETTINGS_KEY = "langflow";
const RUNS_KEY = "langflowRuns";
const KEEP_RUNS = 30;

const base = () => (process.env.LANGFLOW_URL || "").trim().replace(/\/$/, "");
/** The editor's web address (the custom domain if there is one, else the Cloud Run address). */
export const langflowEditorUrl = () => (process.env.LANGFLOW_EDITOR_URL || base()).trim().replace(/\/$/, "");
export const langflowConfigured = () => !!(base() && process.env.LANGFLOW_API_KEY);

const OFF: TaskSettings = { flowId: "", flowName: "", enabled: false };
export async function getLangflowSettings(db: PrismaClient): Promise<LangflowSettings> {
  const row = await db.setting.findUnique({ where: { key: SETTINGS_KEY } });
  const raw = (row ? JSON.parse(row.value) : {}) as Partial<LangflowSettings> & Partial<TaskSettings>;
  // The first version kept one flow (the editor's note) at the top level.
  const legacy = raw.flowId ? { flowId: raw.flowId, flowName: raw.flowName ?? "", enabled: !!raw.enabled } : undefined;
  return {
    note: { ...OFF, ...(raw.note ?? legacy) },
    subject: { ...OFF, ...raw.subject },
    picks: { ...OFF, ...raw.picks },
    quotesNote: { ...OFF, ...raw.quotesNote },
    quotesSubject: { ...OFF, ...raw.quotesSubject },
  };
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
export async function runFlow(db: PrismaClient, flow: { id: string; name: string }, input: string, source: LangflowRun["source"], task?: LangflowTask) {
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
    await logRun(db, { at: new Date().toISOString(), flowId: flow.id, flowName: flow.name, source, task, ok: true, ms: Date.now() - t0, output: output.slice(0, 4000) }).catch(() => {});
    return output;
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await logRun(db, { at: new Date().toISOString(), flowId: flow.id, flowName: flow.name, source, task, ok: false, ms: Date.now() - t0, output: "", error }).catch(() => {});
    throw new Error(error);
  }
}

type BriefingFacts = { latest: { title: string; dek: string }[]; mostRead: { title: string }[]; guests?: string[] };
type Candidate = { title: string; dek: string; reads: number; speaker: string | null };

const storyLines = (c: BriefingFacts) => [
  "New stories:",
  ...c.latest.map((s) => `- ${s.title}${s.dek ? `: ${s.dek}` : ""}`),
  "",
  "Most read this week:",
  ...c.mostRead.map((s) => `- ${s.title}`),
  c.guests?.length ? `\nGuests: ${c.guests.join(", ")}` : "",
];

/** What each task sends to its flow: the instructions and this edition's facts, as plain text. */
export function briefingInput(content: BriefingFacts) {
  return [
    "Write a short, warm editor's note (60 to 110 words, plain text, no title, no greeting line, no sign-off) introducing this edition of The IT Raleche's Briefing, a newsletter about interviews with tech leaders. Mention one or two of the new stories by name. Use only the facts below.",
    "",
    ...storyLines(content),
  ].join("\n");
}
export function subjectInput(content: BriefingFacts) {
  return [
    "Write the words for the email subject line of this edition of The IT Raleche's Briefing, a newsletter about interviews with tech leaders. The email subject will read \"The IT Raleche's Briefing — <your words> <date>\", so give only your words: 3 to 8 words, at most 60 characters, plain text, no quotes, no emoji, no date, no clickbait. Naming a well-known guest works well. Answer with the words only, on one line. Use only the facts below.",
    "",
    ...storyLines(content),
  ].join("\n");
}
export function picksInput(candidates: Candidate[], count: number) {
  return [
    `Choose the ${count} stories that should lead this edition of The IT Raleche's Briefing, a newsletter about interviews with tech leaders, best first. Favour fresh stories with well-known guests and stories readers are already opening; avoid two stories about the same guest. Answer only with the ${count} numbers, separated by commas, for example: 3, 1, 7, 2, 5`,
    "",
    "Stories (newest first, reads over the last 30 days):",
    ...candidates.map((c, i) => `${i + 1}. ${c.title}${c.speaker ? ` (guest: ${c.speaker})` : ""} [${c.reads} reads]${c.dek ? ` — ${c.dek}` : ""}`),
  ].join("\n");
}

type QuotesFacts = { quotes: { text: string; speaker: string; title: string }[]; quizzes: { title: string }[]; guests?: string[] };
const quotesLines = (c: QuotesFacts) => [
  "Quotes in this edition:",
  ...c.quotes.map((q) => `- "${q.text}" (${q.speaker}, from "${q.title}")`),
  "",
  "Quizzes in this edition:",
  ...c.quizzes.map((q) => `- ${q.title}`),
];
export function quotesNoteInput(c: QuotesFacts) {
  return [
    "Write a short, warm editor's note (40 to 80 words, plain text, no title, no greeting line, no sign-off) introducing this edition of The IT Raleche's Quotes & Quiz, a newsletter of memorable lines from interviews with tech leaders plus quizzes. Pick up one quote and say in a sentence why it stuck with you, then invite readers to try the quizzes. Use only the facts below.",
    "",
    ...quotesLines(c),
  ].join("\n");
}
export function quotesSubjectInput(c: QuotesFacts) {
  return [
    "Write the words for the email subject line of this edition of The IT Raleche's Quotes & Quiz. The email subject will read \"The IT Raleche's Quotes & Quiz — <your words> <date>\", so give only your words: 3 to 8 words, at most 60 characters, plain text, no quotes, no emoji, no date, no clickbait. Naming a well-known guest works well. Answer with the words only, on one line. Use only the facts below.",
    "",
    ...quotesLines(c),
  ].join("\n");
}

/** The words a subject flow answered, cleaned up, or "" when they don't look like a subject. */
export function cleanSubject(text: string) {
  const line = (text.split("\n").map((l) => l.trim()).find(Boolean) ?? "")
    .replace(/^(subject( line)?|words)\s*:\s*/i, "")
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/^The IT Raleche'?s (Briefing|Quotes & Quiz)\s*[—–-]\s*/i, "")
    .trim();
  return line.length >= 3 && line.length <= 70 ? line : "";
}
/** The story numbers a picks flow answered, as 0-based indexes (valid, distinct, in order). */
export function parsePicks(text: string, n: number) {
  const out: number[] = [];
  for (const m of text.match(/\d+/g) ?? []) {
    const i = Number(m) - 1;
    if (i >= 0 && i < n && !out.includes(i)) out.push(i);
  }
  return out;
}

/** A test of one flow: only this task runs, with this flow, even when it is switched off for the real send. */
export type OnlyFlow = { task: LangflowTask; flowId: string; flowName: string };

/** Run the flow chosen for a task, or null when that task is off, Langflow isn't set up, or the flow fails. */
async function runTask(db: PrismaClient, task: LangflowTask, input: string, only?: OnlyFlow) {
  if (!langflowConfigured()) return null;
  const s = only ? (only.task === task ? { ...only, enabled: true } : OFF) : (await getLangflowSettings(db))[task];
  if (!s.enabled || !s.flowId) return null;
  try {
    return await runFlow(db, { id: s.flowId, name: s.flowName }, input, only ? "admin" : "briefing", task);
  } catch (e) {
    console.error(`[langflow] ${task} skipped:`, e instanceof Error ? e.message : e);
    return null;
  }
}

/** The editor's note for the briefing, or "" (then the edition goes out without it). */
export async function briefingIntro(db: PrismaClient, content: BriefingFacts, only?: OnlyFlow) {
  const text = await runTask(db, "note", briefingInput(content), only);
  return text ? text.replace(/\r/g, "").slice(0, 1200) : "";
}
/** The subject line words, or "" (then the subject names the guests as before). */
export async function briefingHeadline(db: PrismaClient, content: BriefingFacts, only?: OnlyFlow) {
  const text = await runTask(db, "subject", subjectInput(content), only);
  return text ? cleanSubject(text) : "";
}
/** The stories to lead with, picked by the flow from `candidates`, or null (then the newest stories, as before). */
export async function briefingPicks<T extends Candidate>(db: PrismaClient, candidates: T[], count = 5, only?: OnlyFlow): Promise<T[] | null> {
  if (candidates.length <= count) return null;
  const text = await runTask(db, "picks", picksInput(candidates, count), only);
  const picked = text ? parsePicks(text, candidates.length) : [];
  if (picked.length < Math.min(3, count)) {
    if (text) console.error("[langflow] briefing picks ignored, answer had too few story numbers:", text.slice(0, 120));
    return null;
  }
  // A short answer is topped up with the newest stories it left out.
  const rest = candidates.map((_, i) => i).filter((i) => !picked.includes(i));
  return [...picked, ...rest].slice(0, count).map((i) => candidates[i]);
}

/** Everything the chosen flows add to a briefing: picks first (they change the stories), then note and subject together. */
export async function applyBriefingFlows<C extends BriefingFacts & { latest: unknown[]; intro?: string; headline?: string }>(
  db: PrismaClient,
  content: C,
  candidates: () => Promise<(C["latest"][number] & Candidate)[]>,
  only?: OnlyFlow,
) {
  if (!langflowConfigured()) return content;
  const picksOn = only ? only.task === "picks" : (await getLangflowSettings(db)).picks.enabled;
  if (picksOn) {
    const picked = await briefingPicks(db, await candidates().catch(() => []), content.latest.length || 5, only);
    if (picked) content.latest = picked;
  }
  const [intro, headline] = await Promise.all([briefingIntro(db, content, only), briefingHeadline(db, content, only)]);
  content.intro = intro;
  content.headline = headline;
  return content;
}

/** The Quotes & quiz edition's note and subject line from their flows; each is "" when off or failing. */
export async function applyQuotesFlows<C extends QuotesFacts & { intro?: string; headline?: string }>(db: PrismaClient, content: C, only?: OnlyFlow) {
  if (!langflowConfigured()) return content;
  const [note, subject] = await Promise.all([runTask(db, "quotesNote", quotesNoteInput(content), only), runTask(db, "quotesSubject", quotesSubjectInput(content), only)]);
  content.intro = note ? note.replace(/\r/g, "").slice(0, 1000) : "";
  content.headline = subject ? cleanSubject(subject) : "";
  return content;
}
