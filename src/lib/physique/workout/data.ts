import "server-only";
import type { DateString } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, must } from "@/lib/db/result";
import { requireUser, type Db } from "@/lib/db/server";
import {
  inWeekOf, lastDone, nextTemplate, previousResult, type Exercise, type Previous, type SetRow, type Template, type Workout,
} from "./rules";

const setColumns = "id, exercise_id, exercise_position, set_number, weight, reps, done, reps_min, reps_max, rest_seconds";
const workoutColumns = `id, name, date, template_id, started_at, finished_at, notes, workout_sets(${setColumns})` as const;

type DbSet = {
  id: string; exercise_id: string; exercise_position: number; set_number: number; weight: number | null; reps: number | null;
  done: boolean; reps_min: number | null; reps_max: number | null; rest_seconds: number | null;
};
const toSet = (s: DbSet): SetRow => ({
  id: s.id, exerciseId: s.exercise_id, position: s.exercise_position, number: s.set_number, weight: s.weight, reps: s.reps,
  done: s.done, repsMin: s.reps_min, repsMax: s.reps_max, rest: s.rest_seconds,
});
type DbWorkout = {
  id: string; name: string; date: string; template_id: string | null; started_at: string; finished_at: string | null; notes: string;
  workout_sets: DbSet[];
};
const toWorkout = (w: DbWorkout): Workout => ({
  id: w.id, name: w.name, date: w.date, templateId: w.template_id, startedAt: w.started_at, finishedAt: w.finished_at, notes: w.notes,
  sets: w.workout_sets.map(toSet).sort((a, b) => a.position - b.position || a.number - b.number),
});

export async function loadSets(db: Db, workoutId: string): Promise<SetRow[]> {
  const rows = must(await db.from("workout_sets").select(setColumns).eq("workout_id", workoutId).order("exercise_position").order("set_number"));
  return rows.map(toSet);
}

// The exercise list is the same for everyone and never changes while the app runs, so it is read once.
let list: Promise<Exercise[]> | null = null;
export function loadExercises(db: Db): Promise<Exercise[]> {
  list ??= (async () => {
    const rows = must(await db.from("exercises").select("id, name, primary_muscles, secondary_muscles, equipment").order("name"));
    if (!rows.length) throw new Error("The exercise list is empty.");
    return rows.map((e) => ({ id: e.id, name: e.name, primary: e.primary_muscles, secondary: e.secondary_muscles, equipment: e.equipment }));
  })().catch((error) => { list = null; throw error; });
  return list;
}
async function exercisesFor(db: Db, ids: Iterable<string>): Promise<Record<string, Exercise>> {
  const wanted = new Set(ids);
  return Object.fromEntries((await loadExercises(db)).filter((e) => wanted.has(e.id)).map((e) => [e.id, e]));
}

export async function loadTemplates(db: Db): Promise<Template[]> {
  const rows = must(await db.from("templates")
    .select("id, name, position, suggested, template_items(id, exercise_id, position, sets, reps_min, reps_max, rest_seconds)")
    .order("suggested").order("position").order("created_at"));
  return rows.map((t) => ({
    id: t.id, name: t.name, position: t.position, suggested: t.suggested,
    items: [...t.template_items].sort((a, b) => a.position - b.position)
      .map((i) => ({ id: i.id, exerciseId: i.exercise_id, sets: i.sets, repsMin: i.reps_min, repsMax: i.reps_max, rest: i.rest_seconds })),
  }));
}

/** The workout that is running, or null. */
async function runningWorkout(db: Db): Promise<Workout | null> {
  const rows = must(await db.from("workouts").select(workoutColumns).is("finished_at", null).order("created_at").limit(1));
  return rows[0] ? toWorkout(rows[0]) : null;
}

/** Every finished workout, newest first. Reads in pages because one answer holds at most 1,000 rows. */
async function finishedWorkouts(db: Db): Promise<Workout[]> {
  const all: Workout[] = [];
  for (let from = 0; ; from += 500) {
    const rows = must(await db.from("workouts").select(workoutColumns).not("finished_at", "is", null)
      .order("date", { ascending: false }).order("started_at", { ascending: false }).order("id").range(from, from + 499));
    all.push(...rows.map(toWorkout));
    if (rows.length < 500) return all;
  }
}

/** The last result and hint for each exercise. Looks at the newest sets of each one, however long ago that was. */
export async function loadPrevious(db: Db, exerciseIds: string[], exceptWorkoutId?: string): Promise<Record<string, Previous>> {
  const found = await Promise.all([...new Set(exerciseIds)].map(async (exerciseId) => {
    let query = db.from("workouts").select(`id, name, date, template_id, started_at, finished_at, notes, workout_sets!inner(${setColumns})`)
      .not("finished_at", "is", null).eq("workout_sets.exercise_id", exerciseId);
    if (exceptWorkoutId) query = query.neq("id", exceptWorkoutId);
    const rows = must(await query.order("date", { ascending: false }).order("started_at", { ascending: false }).limit(10));
    return [exerciseId, previousResult(rows.map(toWorkout), exerciseId)] as const;
  }));
  return Object.fromEntries(found.filter((f): f is [string, Previous] => f[1] !== null));
}

export type ActiveData = {
  workout: Workout; exercises: Record<string, Exercise>; previous: Record<string, Previous>;
  /** Other sets of this week, for the weekly count. This workout's own sets are added in the browser. */
  weekSets: Pick<SetRow, "exerciseId" | "done">[]; weekExercises: Record<string, Exercise>;
  elapsedMs: number;
};
export type StartData = {
  today: DateString; templates: Template[]; workouts: Workout[]; exercises: Record<string, Exercise>;
};

/** Everything the Workout page needs: the running workout, or the start screen. */
export async function loadWorkoutPage(): Promise<{ active: ActiveData } | { start: StartData }> {
  const { db } = await requireUser();
  const { today, instant } = await getNow();
  const workout = await runningWorkout(db);
  if (!workout) {
    const [templates, workouts] = await Promise.all([loadTemplates(db), finishedWorkouts(db)]);
    const exercises = await exercisesFor(db, [...workouts.flatMap((w) => w.sets), ...templates.flatMap((t) => t.items)].map((x) => x.exerciseId));
    return { start: { today, templates, workouts, exercises } };
  }
  const ids = workout.sets.map((s) => s.exerciseId);
  const [previous, recent] = await Promise.all([
    loadPrevious(db, ids, workout.id),
    db.from("workouts").select(workoutColumns).neq("id", workout.id).order("date", { ascending: false }).limit(50).then(must),
  ]);
  const weekSets = recent.filter((w) => inWeekOf(w.date, today)).flatMap((w) => toWorkout(w).sets).filter((s) => s.done)
    .map(({ exerciseId, done }) => ({ exerciseId, done }));
  const [exercises, weekExercises] = await Promise.all([exercisesFor(db, ids), exercisesFor(db, weekSets.map((s) => s.exerciseId))]);
  return { active: { workout, exercises, previous, weekSets, weekExercises, elapsedMs: Math.max(0, instant.getTime() - Date.parse(workout.startedAt)) } };
}

export async function loadHistory() {
  const { db } = await requireUser();
  const [{ today }, workouts] = await Promise.all([getNow(), finishedWorkouts(db)]);
  return { today, workouts, exercises: await exercisesFor(db, workouts.flatMap((w) => w.sets.map((s) => s.exerciseId))) };
}

const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export async function loadPastWorkout(id: string) {
  const { db } = await requireUser();
  if (!isId(id)) return null;
  const row = check(await db.from("workouts").select(workoutColumns).eq("id", id).not("finished_at", "is", null).maybeSingle());
  if (!row) return null;
  const workout = toWorkout(row);
  const { today } = await getNow();
  return { today, workout, exercises: await exercisesFor(db, workout.sets.map((s) => s.exerciseId)) };
}

export async function loadTemplate(id: string) {
  const { db } = await requireUser();
  if (!isId(id)) return null;
  const template = (await loadTemplates(db)).find((t) => t.id === id);
  return template ? { template, exercises: await exercisesFor(db, template.items.map((i) => i.exerciseId)) } : null;
}

export type NextWorkout = {
  /** Null when Shyam has no templates of their own. Starting then opens an empty workout. */
  templateId: string | null; name: string; exerciseCount: number;
  lastDoneOn: DateString | null; workoutsThisWeek: number;
  /** Set while a workout is running. The button should then say "Continue". */
  activeWorkoutId: string | null;
};
/** For Physique Today and Home. */
export async function loadNextWorkout(): Promise<NextWorkout> {
  const { db } = await requireUser();
  const [{ today }, templates, running, rows] = await Promise.all([
    getNow(), loadTemplates(db),
    db.from("workouts").select("id").is("finished_at", null).order("created_at").limit(1).then(must),
    db.from("workouts").select("date, template_id, started_at, finished_at").not("finished_at", "is", null)
      .order("date", { ascending: false }).limit(1000).then(must),
  ]);
  const done = lastDone(rows.map((w) => ({ date: w.date, templateId: w.template_id, startedAt: w.started_at, finishedAt: w.finished_at })));
  const next = nextTemplate(templates, done);
  return {
    templateId: next?.id ?? null, name: next?.name ?? "Empty workout", exerciseCount: next?.items.length ?? 0,
    lastDoneOn: next ? done.get(next.id)?.date ?? null : null,
    workoutsThisWeek: rows.filter((w) => inWeekOf(w.date, today)).length,
    activeWorkoutId: running[0]?.id ?? null,
  };
}
