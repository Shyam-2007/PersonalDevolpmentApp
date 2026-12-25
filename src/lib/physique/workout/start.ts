"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError, type ActionResult } from "@/lib/db/result";
import { requireUser, type Db } from "@/lib/db/server";
import { loadPrevious, loadSets } from "./data";

const refresh = () => revalidatePath("/", "layout");
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
function insist(ok: boolean, message = "Something in that was not valid. Refresh the page and try again."): asserts ok {
  if (!ok) throw new UserError(message);
}

/** The same text always gives the same id. */
function idFrom(text: string): string {
  const h = createHash("sha256").update(text).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Starts a workout from a template, or an empty one with null. If a workout is already running, that one is
 * returned and nothing new is made. Go to /physique/workout afterwards.
 */
export async function startWorkout(templateId: string | null): Promise<ActionResult<{ workoutId: string; alreadyRunning: boolean }>> {
  return runAction(async () => {
    const { db, userId } = await requireUser();
    insist(templateId === null || isId(templateId));
    const { today, instant } = await getNow();
    const template = templateId === null ? null : check(await db.from("templates")
      .select("id, name, template_items(exercise_id, position, sets, reps_min, reps_max, rest_seconds)").eq("id", templateId).maybeSingle());
    insist(templateId === null || template !== null, "That template no longer exists. Pick another one.");

    // Two quick taps both see the same number of workouts, so both make the same id and the database refuses the second.
    for (let attempt = 0; attempt < 5; attempt++) {
      const seen = await db.from("workouts").select("id, finished_at", { count: "exact" })
        .order("finished_at", { ascending: false, nullsFirst: true }).order("created_at").limit(1);
      const [latest] = must(seen);
      if (latest && latest.finished_at === null) {
        // The other tap may still be adding the template's sets. Give it a moment, so the page does not open half filled.
        for (let i = 0; attempt > 0 && template?.template_items.length && i < 10 && !(await loadSets(db, latest.id)).length; i++) {
          await new Promise((done) => setTimeout(done, 200));
        }
        refresh();
        return { workoutId: latest.id, alreadyRunning: true };
      }
      const id = idFrom(`${userId}:${seen.count}:${attempt}`);
      const made = await db.from("workouts").insert({
        id, date: today, template_id: template?.id ?? null, name: template?.name ?? "Workout", started_at: instant.toISOString(),
      });
      if (made.error?.code === "23505") continue;
      check(made);
      if (template) await addTemplateSets(db, id, template.template_items);
      refresh();
      return { workoutId: id, alreadyRunning: false };
    }
    throw new UserError("The workout did not start. Try again.");
  });
}

type Item = { exercise_id: string; position: number; sets: number; reps_min: number; reps_max: number; rest_seconds: number };
async function addTemplateSets(db: Db, workoutId: string, items: Item[]) {
  try {
    const previous = await loadPrevious(db, items.map((i) => i.exercise_id), workoutId);
    const rows = [...items].sort((a, b) => a.position - b.position).flatMap((item, i) => Array.from({ length: item.sets }, (_, s) => ({
      workout_id: workoutId, exercise_id: item.exercise_id, exercise_position: i + 1, set_number: s + 1, done: false,
      // Start from last time's numbers, so most sets need one tap.
      weight: previous[item.exercise_id]?.sets[s]?.weight ?? null, reps: previous[item.exercise_id]?.sets[s]?.reps ?? null,
      reps_min: item.reps_min, reps_max: item.reps_max, rest_seconds: item.rest_seconds,
    })));
    if (rows.length) check(await db.from("workout_sets").insert(rows));
  } catch (error) {
    // Never leave a half-made workout behind.
    await db.from("workouts").delete().eq("id", workoutId);
    throw error;
  }
}
