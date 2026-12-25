"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError } from "@/lib/db/result";
import type { RowChange } from "@/lib/db/rows";
import { requireUser } from "@/lib/db/server";
import { loadAi } from "@/lib/goals";
import { answersOf, comesBackOn, inOrder, monthlyProject, planConcepts, safeUrl, type AiInput, type Concept } from "@/lib/rules/ai-learning";

function text(value: unknown, name: string, max: number, optional = false): string {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean && !optional) throw new UserError(`${name} cannot be empty.`);
  if (clean.length > max) throw new UserError(`${name} is too long. Keep it under ${max} characters.`);
  return clean;
}
function link(value: unknown): string {
  const clean = text(value, "Link", 2000, true);
  if (!clean) return "";
  const url = safeUrl(clean);
  if (!url) throw new UserError("The link needs to start with https:// or http://.");
  return url;
}
function id(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9a-f-]{36}$/i.test(value)) throw new UserError("That is not there any more. Reload the page.");
  return value;
}
function found(rows: unknown[]) {
  if (!rows.length) throw new UserError("That is not there any more. Reload the page.");
}
/** The same words always give the same id, so saving twice at the same moment can never make two rows. */
function fixedId(...parts: (string | number)[]): string {
  const h = createHash("sha256").update(parts.join("/")).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const show = () => revalidatePath("/", "layout");

function conceptIn(input: AiInput, conceptId: string): Concept {
  const concept = input.concepts.find((c) => c.id === id(conceptId));
  if (!concept) throw new UserError("That concept is not there any more. Reload the page.");
  return concept;
}

/**
 * The next concept shows as this week's without saving anything. The first tick or text saves the start, here.
 * It only changes a waiting row, so running it twice does nothing the second time.
 */
async function start(input: AiInput, concept: Concept) {
  if (concept.status === "skipped") throw new UserError("That concept is skipped. Bring it back on the Path tab first.");
  if (concept.status !== "waiting") return;
  if (planConcepts(input).concept?.id !== concept.id) throw new UserError("This week’s concept has changed. Reload the page.");
  const { db } = await requireUser();
  await db.from("ai_concepts").update({ status: "active", started_on: input.today, review_on: null })
    .eq("id", concept.id).eq("status", "waiting").then(check);
}

export async function setConceptStep(conceptId: string, step: "resource" | "try", done: boolean) {
  return runAction(async () => {
    const { db } = await requireUser();
    const input = await loadAi();
    const concept = conceptIn(input, conceptId);
    await start(input, concept);
    const value = done ? (await getNow()).instant.toISOString() : null;
    await db.from("ai_concepts").update(step === "resource" ? { resource_done_at: value } : { tried_at: value }).eq("id", concept.id).then(check);
    show();
    return null;
  });
}

type Attempt = {
  conceptId: string;
  /** How many answers were already given when the box opened. Tells a late save apart from a new attempt. */
  attempt: number;
  text: string;
};

/** Writes the one draft of this attempt, with its result if there is one. A finished answer is never changed. */
async function writeAnswer(conceptId: string, attempt: number, row: { text: string; date: string; result?: "clear" | "not_yet" }) {
  const { db } = await requireUser();
  const update = () => db.from("ai_explanations").update(row).eq("concept_id", conceptId).is("result", null).select("id").then(must);
  if ((await update()).length) return;
  const made = await db.from("ai_explanations")
    .upsert({ id: fixedId("explanation", conceptId, attempt), concept_id: conceptId, ...row }, { onConflict: "id", ignoreDuplicates: true })
    .select("id").then(must);
  if (!made.length) await update();
}

export async function saveDraft({ conceptId, attempt, text: words }: Attempt) {
  return runAction(async () => {
    const clean = typeof words === "string" ? words.slice(0, 20_000) : "";
    const input = await loadAi();
    const concept = conceptIn(input, conceptId);
    // The answer was already given, so this is an old autosave arriving late.
    if (answersOf(concept, input.explanations).length !== attempt) return null;
    await start(input, concept);
    await writeAnswer(concept.id, attempt, { text: clean, date: input.today });
    show();
    return null;
  });
}

export type Outcome = {
  result: "clear" | "not_yet";
  /** The Monday it comes back, after "Not yet". */
  backOn: string | null;
  /** Whether a new concept starts that Monday too. */
  withNew: boolean;
  /** Only sent now, after the new attempt was given a result. */
  earlier: { date: string; text: string } | null;
};

export async function giveResult({ conceptId, attempt, text: words, result }: Attempt & { result: "clear" | "not_yet" }) {
  return runAction(async (): Promise<Outcome> => {
    if (result !== "clear" && result !== "not_yet") throw new UserError("Pick Clear or Not yet.");
    const clean = text(words, "Your explanation", 20_000);
    const { db } = await requireUser();
    const input = await loadAi();
    const concept = conceptIn(input, conceptId);
    const answers = answersOf(concept, input.explanations);
    const given = answers[attempt];
    const earlier = answers.slice(0, attempt).at(-1);
    const final = given?.result ?? result;
    const backOn = final === "not_yet" ? (given && concept.review_on) || comesBackOn(input.today) : null;
    if (!given) {
      await start(input, concept);
      // The concept first: if the second write fails, pressing the button again finishes the job.
      const change: RowChange<"ai_concepts"> = { status: final === "clear" ? "clear" : "review", review_on: backOn };
      await db.from("ai_concepts").update(change).eq("id", concept.id).neq("status", "skipped").select("id").then(must).then(found);
      await writeAnswer(concept.id, attempt, { text: clean, date: input.today, result: final });
      show();
    }
    const others = input.concepts.filter((c) => c.id !== concept.id);
    return {
      result: final, backOn,
      withNew: !others.some((c) => c.status === "review" || c.status === "active") && others.some((c) => c.status === "waiting"),
      earlier: earlier ? { date: earlier.date, text: earlier.text } : null,
    };
  });
}

export type ConceptInput = { title: string; stage: number; resourceTitle: string; resourceUrl: string; tryThis: string };
function conceptFields(input: ConceptInput) {
  if (![1, 2, 3, 4].includes(input.stage)) throw new UserError("Pick one of the four stages.");
  const resource_url = link(input.resourceUrl);
  const resource_title = text(input.resourceTitle, "Resource", 200, true) || (resource_url && new URL(resource_url).hostname.replace(/^www\./, ""));
  return { title: text(input.title, "Concept", 200), stage: input.stage, resource_title, resource_url, try_this: text(input.tryThis, "Thing to try", 500, true) };
}

export async function addConcept(input: ConceptInput) {
  return runAction(async () => {
    const fields = conceptFields(input);
    const { db } = await requireUser();
    const { concepts } = await loadAi();
    await db.from("ai_concepts").insert({ ...fields, position: Math.max(0, ...concepts.map((c) => c.position)) + 1 }).then(check);
    show();
    return null;
  });
}

export async function saveConcept(conceptId: string, input: ConceptInput) {
  return runAction(async () => {
    const change: RowChange<"ai_concepts"> = conceptFields(input);
    const { db } = await requireUser();
    const ai = await loadAi();
    const concept = conceptIn(ai, conceptId);
    if (change.stage !== concept.stage) change.position = Math.max(0, ...ai.concepts.map((c) => c.position)) + 1;
    // A different resource has not been watched yet.
    if (change.resource_url !== concept.resource_url && concept.status === "active") change.resource_done_at = null;
    await db.from("ai_concepts").update(change).eq("id", concept.id).then(check);
    show();
    return null;
  });
}

export async function setSkipped(conceptId: string, skipped: boolean) {
  return runAction(async () => {
    const { db } = await requireUser();
    const query = skipped
      ? db.from("ai_concepts").update({ status: "skipped", review_on: null }).eq("id", id(conceptId)).neq("status", "clear")
      : db.from("ai_concepts").update({ status: "waiting", started_on: null, review_on: null }).eq("id", id(conceptId)).in("status", ["skipped", "waiting"]);
    await query.select("id").then(must).then(found);
    show();
    return null;
  });
}

/** Moves a concept one place up or down inside its stage. All new places are saved in one go. */
export async function moveConcept(conceptId: string, by: -1 | 1) {
  return runAction(async () => {
    if (by !== -1 && by !== 1) throw new UserError("Pick up or down.");
    const { db } = await requireUser();
    const input = await loadAi();
    const path = inOrder(input.concepts);
    const from = path.indexOf(conceptIn(input, conceptId));
    const other = path[from + by];
    if (!other || other.stage !== path[from].stage) return null;
    [path[from], path[from + by]] = [other, path[from]];
    await db.from("ai_concepts")
      .upsert(path.map(({ id, stage, title }, i) => ({ id, stage, title, position: i + 1 })), { onConflict: "id" }).then(check);
    show();
    return null;
  });
}

export async function addProject(input: { title: string; goal: string }) {
  return runAction(async () => {
    const row = { title: text(input.title, "Project", 200), goal: text(input.goal, "What it should do", 500, true) };
    const { db, userId } = await requireUser();
    const { projects, today } = await loadAi();
    const open = monthlyProject(projects);
    if (open) throw new UserError(`Finish ${open.title} first. One project at a time.`);
    // Two taps at the same moment get the same id, so only one project is made.
    const project = fixedId("project", userId, projects.length);
    await db.from("ai_projects").upsert({ id: project, ...row, monthly: true, started_on: today }, { onConflict: "id", ignoreDuplicates: true }).then(check);
    show();
    return null;
  });
}

export async function saveNote(projectId: string, note: string) {
  return runAction(async () => {
    const latest_note = text(note, "Note", 2000);
    const { db } = await requireUser();
    await db.from("ai_projects").update({ latest_note }).eq("id", id(projectId)).eq("status", "active").select("id").then(must).then(found);
    show();
    return null;
  });
}

export async function finishProject(projectId: string, input: { built: string; broke: string; learned: string; url: string }) {
  return runAction(async () => {
    const change = {
      built: text(input.built, "What you built", 2000, true), broke: text(input.broke, "What broke", 2000),
      learned: text(input.learned, "What you learned", 2000), url: link(input.url) || null,
    };
    const { db } = await requireUser();
    const { today } = await getNow();
    await db.from("ai_projects").update({ ...change, status: "finished", finished_on: today })
      .eq("id", id(projectId)).eq("status", "active").select("id").then(must).then(found);
    show();
    return null;
  });
}
