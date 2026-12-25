"use server";

import { revalidatePath } from "next/cache";
import { addDays, timeToMinutes } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError } from "@/lib/db/result";
import type { RowChange } from "@/lib/db/rows";
import { requireUser, type Db } from "@/lib/db/server";
import { respread } from "@/lib/plan";
import { nextAfterToday } from "@/lib/rules/assignments";
import { loadClasswork } from "./load";
import { starterRows, syncCanvas } from "./sync";

function text(value: unknown, name: string, max: number, optional = false): string {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean && !optional) throw new UserError(`${name} cannot be empty.`);
  if (clean.length > max) throw new UserError(`${name} is too long. Keep it under ${max} characters.`);
  return clean;
}
function date(value: unknown, name: string): string {
  const real = typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value))
    && new Date(value).toISOString().startsWith(value);
  if (!real) throw new UserError(`${name} needs a real date.`);
  return value as string;
}
function minutes(value: unknown, name = "Minutes"): number {
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > 1440) throw new UserError(`${name} needs to be a whole number from 1 to 1440.`);
  return value as number;
}
function id(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9a-f-]{36}$/i.test(value)) throw new UserError("That is not there any more. Reload the page.");
  return value;
}
/** For writes that must hit a row. */
function found(rows: unknown[]) {
  if (!rows.length) throw new UserError("That is not there any more. Reload the page.");
}
async function spreadAndShow(db: Db) {
  await respread(db);
  revalidatePath("/", "layout");
}

export async function checkCanvasNow() {
  return runAction(() => syncCanvas({ onlyIfDue: false }));
}

export async function setStepDone(stepId: string, done: boolean) {
  return runAction(async () => {
    const { db } = await requireUser();
    const { today, instant } = await getNow();
    const step = await db.from("assignment_steps").select("id, planned_date, done_at, assignments(done_at)").eq("id", id(stepId)).maybeSingle().then(check);
    if (!step) throw new UserError("That step is not there any more. Reload the page.");
    if (step.assignments?.done_at) throw new UserError("This assignment is finished. Undo that first.");
    if (Boolean(step.done_at) !== done) {
      await db.from("assignment_steps").update(done
        // A step that had no day was done today.
        ? { done_at: instant.toISOString(), done_with_assignment: false, planned_date: step.planned_date ?? today }
        : { done_at: null, done_with_assignment: false }).eq("id", step.id).then(check);
    }
    await spreadAndShow(db);
    return null;
  });
}

type StepInput = { title: string; minutes: number; /** Empty lets the app pick the day. */ day: string };

export async function addStep(assignmentId: string, input: StepInput) {
  return runAction(async () => {
    const row = { assignment_id: id(assignmentId), title: text(input.title, "What to do", 200), minutes: minutes(input.minutes), ...await chosenDay(input.day) };
    const { db } = await requireUser();
    const last = await db.from("assignment_steps").select("position").eq("assignment_id", row.assignment_id).order("position", { ascending: false }).limit(1).then(must);
    await db.from("assignment_steps").insert({ ...row, position: (last[0]?.position ?? -1) + 1 }).then(check);
    await spreadAndShow(db);
    return null;
  });
}

async function chosenDay(day: string) {
  if (!day) return { planned_date: null, moved_by_hand: false };
  const { today } = await getNow();
  if (date(day, "Day") < today) throw new UserError("Pick today or a later day.");
  return { planned_date: day, moved_by_hand: true };
}

export async function saveStep(stepId: string, input: StepInput) {
  return runAction(async () => {
    const change: RowChange<"assignment_steps"> = { title: text(input.title, "What to do", 200), minutes: minutes(input.minutes) };
    const { db } = await requireUser();
    const step = await db.from("assignment_steps").select("planned_date, done_at").eq("id", id(stepId)).maybeSingle().then(check);
    if (!step) throw new UserError("That step is not there any more. Reload the page.");
    // Only a different day counts as moved by hand. A finished step keeps its day.
    if (!step.done_at && input.day !== (step.planned_date ?? "")) Object.assign(change, await chosenDay(input.day));
    await db.from("assignment_steps").update(change).eq("id", stepId).then(check);
    await spreadAndShow(db);
    return null;
  });
}

export async function deleteStep(stepId: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    await db.from("assignment_steps").delete().eq("id", id(stepId)).select("id").then(must).then(found);
    await spreadAndShow(db);
    return null;
  });
}

/** Puts a deleted step back in its old place. */
export async function restoreStep(step: { assignmentId: string; title: string; minutes: number; position: number; day: string | null; movedByHand: boolean; done: boolean }) {
  return runAction(async () => {
    const { db } = await requireUser();
    const { instant } = await getNow();
    if (!Number.isInteger(step.position)) throw new UserError("That step could not be put back.");
    await db.from("assignment_steps").insert({
      assignment_id: id(step.assignmentId), title: text(step.title, "What to do", 200), minutes: minutes(step.minutes), position: step.position,
      planned_date: step.day && date(step.day, "Day"), moved_by_hand: step.movedByHand === true && step.day !== null, done_at: step.done ? instant.toISOString() : null,
    }).then(check);
    await spreadAndShow(db);
    return null;
  });
}

/** Marks an assignment finished and ticks its open steps, or undoes exactly that. */
export async function setAssignmentDone(assignmentId: string, done: boolean) {
  return runAction(async () => {
    const { db } = await requireUser();
    const doneAt = (await getNow()).instant.toISOString();
    // The plan ignores open steps of a finished assignment, so stopping halfway in either direction does no harm.
    if (done) {
      const rows = await db.from("assignments").update({ done_at: doneAt }).eq("id", id(assignmentId)).is("done_at", null).select("id").then(must);
      if (rows.length) {
        await db.from("assignment_steps").update({ done_at: doneAt, done_with_assignment: true }).eq("assignment_id", assignmentId).is("done_at", null).then(check);
      }
    } else {
      await db.from("assignment_steps").update({ done_at: null, done_with_assignment: false }).eq("assignment_id", id(assignmentId)).eq("done_with_assignment", true).then(check);
      await db.from("assignments").update({ done_at: null }).eq("id", assignmentId).select("id").then(must).then(found);
    }
    await spreadAndShow(db);
    return null;
  });
}

/** Keeps the steps in the plan and asks again tomorrow. */
export async function notTurnedInYet(assignmentId: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    const { today } = await getNow();
    await db.from("assignments").update({ ask_again_on: addDays(today, 1) }).eq("id", id(assignmentId)).select("id").then(must).then(found);
    await spreadAndShow(db);
    return null;
  });
}

export async function doOneFromTomorrow() {
  return runAction(async () => {
    const { db } = await requireUser();
    const plan = await loadClasswork();
    const next = nextAfterToday(plan);
    if (!next || next.step.planned_date !== addDays(plan.today, 1)) throw new UserError("Nothing is planned for tomorrow any more.");
    await db.from("assignment_steps").update({ planned_date: plan.today, moved_by_hand: true }).eq("id", next.step.id).then(check);
    await spreadAndShow(db);
    return null;
  });
}

type AssignmentInput = { title: string; course: string; dueDate: string };
const assignmentFields = (input: AssignmentInput) => ({
  title: text(input.title, "Title", 300), course: text(input.course, "Course", 120, true), due_date: date(input.dueDate, "Due date"),
});

export async function addAssignment(input: AssignmentInput) {
  return runAction(async () => {
    const { db } = await requireUser();
    const row = await db.from("assignments").insert(assignmentFields(input)).select("id, title").single().then(must);
    await db.from("assignment_steps").insert(starterRows(row)).then(check);
    await spreadAndShow(db);
    return null;
  });
}

/** Only for assignments added by hand. Canvas would overwrite changes to its own. */
export async function saveAssignment(assignmentId: string, input: AssignmentInput) {
  return runAction(async () => {
    const { db } = await requireUser();
    await db.from("assignments").update(assignmentFields(input)).eq("id", id(assignmentId)).is("feed_uid", null).select("id").then(must).then(found);
    await spreadAndShow(db);
    return null;
  });
}

export async function deleteAssignment(assignmentId: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    await db.from("assignments").delete().eq("id", id(assignmentId)).is("feed_uid", null).select("id").then(must).then(found);
    await spreadAndShow(db);
    return null;
  });
}

export async function saveStudySettings(input: { dailyCap: number; stopTime: string }) {
  return runAction(async () => {
    const daily_cap_minutes = minutes(input.dailyCap, "Most minutes a day");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.stopTime)) throw new UserError("Stop time needs a real time.");
    // An earlier stop time is almost always AM picked by mistake, and it would leave today without any room.
    if (timeToMinutes(input.stopTime) < 720) throw new UserError("Pick a stop time from 12 PM to 11:59 PM.");
    const { db, userId } = await requireUser();
    await db.from("study_settings").update({ daily_cap_minutes, stop_time: input.stopTime }).eq("user_id", userId).then(check);
    await spreadAndShow(db);
    return null;
  });
}
