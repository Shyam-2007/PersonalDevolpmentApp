"use server";

import { revalidatePath } from "next/cache";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError, type ActionResult } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { loadPrevious, loadSets } from "@/lib/physique/workout/data";
import { DEFAULT_REST, type Previous, type SetRow } from "@/lib/physique/workout/rules";
import type { SaveInput, SaveResult } from "./store";
import { placeSets } from "./sync";

const refresh = () => revalidatePath("/", "layout");
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const whole = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const orNull = (v: unknown, test: (v: unknown) => boolean) => v === null || test(v);
function insist(ok: boolean, message = "Something in that was not valid. Refresh the page and try again."): asserts ok {
  if (!ok) throw new UserError(message);
}

const validSet = (s: SetRow) =>
  isId(s.id) && isId(s.exerciseId) && whole(s.position, 0, 100_000) && whole(s.number, 1, 100_000) && typeof s.done === "boolean" &&
  orNull(s.weight, (v) => typeof v === "number" && v >= 0 && v <= 9999) && orNull(s.reps, (v) => whole(v, 0, 999)) &&
  orNull(s.repsMin, (v) => whole(v, 1, 999)) && orNull(s.repsMax, (v) => whole(v, 1, 999)) && orNull(s.rest, (v) => whole(v, 0, 3600));

/** Saves changes from the phone. Sending the same changes twice has the same result as sending them once. */
export async function saveWorkout(input: SaveInput): Promise<ActionResult<SaveResult>> {
  return runAction<SaveResult>(async () => {
    const { db } = await requireUser();
    insist(isId(input.workoutId) && typeof input.startedAt === "string" && Array.isArray(input.sets) && input.sets.length <= 1000 &&
      input.sets.every(validSet) && Array.isArray(input.deleted) && input.deleted.length <= 1000 && input.deleted.every(isId) &&
      orNull(input.notes, (v) => typeof v === "string" && v.length <= 5000) &&
      orNull(input.finishedAgo, (v) => typeof v === "number" && Number.isFinite(v) && v >= 0));
    const { workoutId } = input;
    const find = async () => check(await db.from("workouts").select("started_at, finished_at, notes").eq("id", workoutId).maybeSingle());
    const workout = await find();
    if (!workout || workout.started_at !== input.startedAt) {
      refresh();
      return { status: "gone" };
    }
    for (let i = 0; i < input.deleted.length; i += 100) {
      check(await db.from("workout_sets").delete().eq("workout_id", workoutId).in("id", input.deleted.slice(i, i + 100)));
    }
    if (input.sets.length) {
      const rows = placeSets(input.sets, await loadSets(db, workoutId));
      const saved = await db.from("workout_sets").upsert(rows.map((s) => ({
        id: s.id, workout_id: workoutId, exercise_id: s.exerciseId, exercise_position: s.position, set_number: s.number,
        weight: s.weight, reps: s.reps, done: s.done, reps_min: s.repsMin, reps_max: s.repsMax, rest_seconds: s.rest,
      })));
      if (saved.error && !(await find())) return { status: "gone" };
      check(saved);
    }
    const change: { notes?: string; finished_at?: string } = {};
    if (input.notes !== null) change.notes = input.notes;
    if (input.finishedAgo !== null && !workout.finished_at) {
      const { instant } = await getNow();
      change.finished_at = new Date(Math.max(Date.parse(workout.started_at), instant.getTime() - input.finishedAgo)).toISOString();
    }
    if (Object.keys(change).length) check(await db.from("workouts").update(change).eq("id", workoutId));
    refresh();
    return {
      status: "saved", sets: await loadSets(db, workoutId), notes: change.notes ?? workout.notes,
      finished: Boolean(workout.finished_at ?? change.finished_at),
    };
  });
}

export async function discardWorkout(workoutId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { db } = await requireUser();
    insist(isId(workoutId));
    check(await db.from("workouts").delete().eq("id", workoutId).is("finished_at", null));
    refresh();
    return null;
  });
}

/** Last time's numbers for an exercise that was just added. */
export async function previousFor(exerciseId: string): Promise<ActionResult<Previous | null>> {
  return runAction(async () => {
    const { db } = await requireUser();
    insist(isId(exerciseId));
    return (await loadPrevious(db, [exerciseId]))[exerciseId] ?? null;
  });
}

export type TemplateInput = {
  /** Made in the browser, so saving a new template twice cannot make two. */
  id: string; isNew: boolean; name: string;
  items: { id: string; exerciseId: string; sets: number; repsMin: number; repsMax: number; rest: number }[];
};
export async function saveTemplate(input: TemplateInput): Promise<ActionResult> {
  return runAction(async () => {
    const { db } = await requireUser();
    insist(isId(input.id) && typeof input.name === "string" && Array.isArray(input.items) && input.items.length <= 50 &&
      input.items.every((i) => isId(i.id) && isId(i.exerciseId)));
    const name = input.name.trim();
    insist(name !== "", "Give the template a name.");
    insist(name.length <= 80, "Use a name of 80 letters or fewer.");
    insist(input.items.length > 0, "Add at least one exercise.");
    for (const i of input.items) {
      insist(whole(i.sets, 1, 20), "Sets go from 1 to 20.");
      insist(whole(i.repsMin, 1, 999) && whole(i.repsMax, 1, 999) && i.repsMax >= i.repsMin, "The first number of reps has to be the smaller one.");
      insist(whole(i.rest ?? DEFAULT_REST, 0, 3600), "Rest goes up to 60 minutes.");
    }
    if (input.isNew) {
      const [last] = must(await db.from("templates").select("position").order("position", { ascending: false }).limit(1));
      check(await db.from("templates").upsert({ id: input.id, name, position: (last?.position ?? 0) + 1 }));
    } else {
      const changed = must(await db.from("templates").update({ name }).eq("id", input.id).select("id"));
      insist(changed.length === 1, "That template no longer exists. Go back and make a new one.");
    }
    check(await db.from("template_items").upsert(input.items.map((i, index) => ({
      id: i.id, template_id: input.id, exercise_id: i.exerciseId, position: index + 1,
      sets: i.sets, reps_min: i.repsMin, reps_max: i.repsMax, rest_seconds: i.rest,
    }))));
    check(await db.from("template_items").delete().eq("template_id", input.id).not("id", "in", `(${input.items.map((i) => i.id).join(",")})`));
    refresh();
    return null;
  });
}

export async function deleteTemplate(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { db } = await requireUser();
    insist(isId(id));
    check(await db.from("templates").delete().eq("id", id));
    refresh();
    return null;
  });
}
