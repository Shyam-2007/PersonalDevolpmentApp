import { addDays, weekStart, type DateString } from "@/lib/dates";

// Pure calculations for the Workout page. No database calls and no browser code in here.

export type Exercise = { id: string; name: string; primary: string[]; secondary: string[]; equipment: string };
export type SetRow = {
  id: string; exerciseId: string;
  /** Which block of the workout the set is in, and its place there. Both keep their number when others are removed. */
  position: number; number: number;
  weight: number | null; reps: number | null; done: boolean;
  repsMin: number | null; repsMax: number | null; rest: number | null;
};
export type Workout = {
  id: string; name: string; date: DateString; templateId: string | null;
  startedAt: string; finishedAt: string | null; notes: string; sets: SetRow[];
};
export type Template = {
  id: string; name: string; position: number; suggested: boolean;
  items: { id: string; exerciseId: string; sets: number; repsMin: number; repsMax: number; rest: number }[];
};

export const DEFAULT_REST = 120;
export const WEEKLY_GOAL = { min: 8, max: 10 };
/** The muscles the weekly goal is for. The rest are counted but have no goal. */
export const MAIN_MUSCLES = [
  "chest", "lats", "middle back", "shoulders", "biceps", "triceps",
  "quadriceps", "hamstrings", "glutes", "calves", "abdominals"];

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const equipmentNames: Record<string, string> = {
  "body only": "Body weight", cable: "Cable machine", "e-z curl bar": "EZ curl bar", other: "Other equipment",
  bands: "Bands", kettlebells: "Kettlebell",
};
export const equipmentName = (equipment: string) => equipmentNames[equipment] ?? capital(equipment);
const weighted = new Set(["barbell", "dumbbell", "cable", "machine", "kettlebells", "e-z curl bar", "medicine ball"]);
/** Bodyweight exercises, bands and the like may leave the weight empty. */
export const needsWeight = (equipment: string) => weighted.has(equipment);

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
export const formatNumber = (n: number) => number.format(n);
/** "135 × 8", or "8 reps" with no weight. */
export const formatSet = (s: { weight: number | null; reps: number | null }) =>
  s.weight ? `${formatNumber(s.weight)} × ${s.reps ?? 0}` : `${s.reps ?? 0} ${s.reps === 1 ? "rep" : "reps"}`;

/** A number typed by hand. Null when empty, undefined when it is not a usable number. */
export function parseNumber(text: string, { decimals, max }: { decimals: boolean; max: number }): number | null | undefined {
  const clean = text.trim().replace(",", ".");
  if (clean === "") return null;
  if (!(decimals ? /^(\d+\.?\d*|\.\d+)$/ : /^\d+$/).test(clean)) return undefined;
  const value = Number(clean);
  return value <= max ? value : undefined;
}

/** A workout's sets in order, one group per exercise. */
export function groupSets(sets: SetRow[]): { key: string; exerciseId: string; position: number; sets: SetRow[] }[] {
  const groups = new Map<string, { key: string; exerciseId: string; position: number; sets: SetRow[] }>();
  const sorted = [...sets].sort((a, b) => a.position - b.position || a.number - b.number || (a.id < b.id ? -1 : 1));
  for (const set of sorted) {
    const key = `${set.position}:${set.exerciseId}`;
    if (!groups.has(key)) groups.set(key, { key, exerciseId: set.exerciseId, position: set.position, sets: [] });
    groups.get(key)!.sets.push(set);
  }
  return [...groups.values()];
}

/** Sets per muscle: each ticked set counts 1 for primary muscles and 0.5 for secondary ones. */
export function countSets(sets: Pick<SetRow, "exerciseId" | "done">[], exercises: Record<string, Exercise>): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const set of sets) {
    const exercise = exercises[set.exerciseId];
    if (!set.done || !exercise) continue;
    const primary = new Set(exercise.primary);
    for (const m of primary) totals[m] = (totals[m] ?? 0) + 1;
    for (const m of new Set(exercise.secondary)) if (!primary.has(m)) totals[m] = (totals[m] ?? 0) + 0.5;
  }
  return totals;
}

export const inWeekOf = (date: DateString, today: DateString) => {
  const monday = weekStart(today);
  return date >= monday && date <= addDays(monday, 6);
};
/** Sets per muscle in the week (Monday to Sunday) that holds `today`. */
export const weeklySets = (workouts: Pick<Workout, "date" | "sets">[], exercises: Record<string, Exercise>, today: DateString) =>
  countSets(workouts.filter((w) => inWeekOf(w.date, today)).flatMap((w) => w.sets), exercises);

export type Previous = { sets: { weight: number | null; reps: number | null }[]; date: DateString; hint: string | null };

const newestFirst = (a: Pick<Workout, "date" | "startedAt">, b: Pick<Workout, "date" | "startedAt">) =>
  b.date.localeCompare(a.date) || Date.parse(b.startedAt) - Date.parse(a.startedAt);

/** The ticked sets from the last finished workout that had this exercise, in order. */
export function previousResult(workouts: Workout[], exerciseId: string, exceptWorkoutId?: string): Previous | null {
  const last = workouts
    .filter((w) => w.finishedAt && w.id !== exceptWorkoutId && w.sets.some((s) => s.exerciseId === exerciseId && s.done))
    .sort(newestFirst)[0];
  if (!last) return null;
  const sets = groupSets(last.sets.filter((s) => s.exerciseId === exerciseId)).flatMap((g) => g.sets);
  return {
    date: last.date, hint: progressionHint(sets),
    sets: sets.filter((s) => s.done).map(({ weight, reps }) => ({ weight, reps })),
  };
}

/** Suggests more weight when every set last time was done and reached the top of its rep range. */
export function progressionHint(sets: Pick<SetRow, "weight" | "reps" | "done" | "repsMax">[]): string | null {
  if (!sets.length || !sets.every((s) => s.done && s.repsMax !== null && s.reps !== null && s.reps >= s.repsMax)) return null;
  const weights = new Set(sets.map((s) => s.weight ?? 0));
  const [weight] = weights;
  return weights.size === 1 && weight > 0
    ? `Every set reached the top last time. Try ${formatNumber(weight + 2.5)} to ${formatNumber(weight + 5)} lbs.`
    : "Every set reached the top last time. Try 2.5 to 5 lbs more.";
}

/** weight × (1 + reps ÷ 30), about what could be lifted once. */
export const liftScore = (weight: number, reps: number) => weight * (1 + reps / 30);

export type PersonalRecord = { exerciseId: string; workoutId: string; date: DateString; weight: number | null; reps: number; score: number };
/** The best ticked set of each exercise, newest record first. With no weight, the most reps wins. A tie keeps the first one. */
export function personalRecords(workouts: Workout[]): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  for (const w of [...workouts].filter((x) => x.finishedAt).sort(newestFirst).reverse()) {
    for (const s of w.sets) {
      if (!s.done || !s.reps) continue;
      const score = liftScore(s.weight ?? 0, s.reps);
      const old = best.get(s.exerciseId);
      if (!old || score > old.score || (score === 0 && old.score === 0 && s.reps > old.reps)) {
        best.set(s.exerciseId, { exerciseId: s.exerciseId, workoutId: w.id, date: w.date, weight: s.weight || null, reps: s.reps, score });
      }
    }
  }
  return [...best.values()].reverse().sort((a, b) => b.date.localeCompare(a.date));
}

/** When each template was last finished. */
export function lastDone(workouts: Pick<Workout, "templateId" | "date" | "startedAt" | "finishedAt">[]): Map<string, { date: DateString; startedAt: string }> {
  const last = new Map<string, { date: DateString; startedAt: string }>();
  for (const w of workouts) {
    if (!w.templateId || !w.finishedAt) continue;
    const old = last.get(w.templateId);
    if (!old || newestFirst(w, old) < 0) last.set(w.templateId, { date: w.date, startedAt: w.startedAt });
  }
  return last;
}

/** Shyam's own templates take turns: never done comes first, in order, then the one done longest ago. */
export function nextTemplate<T extends Pick<Template, "id" | "position" | "suggested">>(templates: T[], done: ReturnType<typeof lastDone>): T | null {
  return templates.filter((t) => !t.suggested).sort((a, b) => {
    const x = done.get(a.id), y = done.get(b.id);
    if (x && y) return newestFirst(y, x) || a.position - b.position;
    return x ? 1 : y ? -1 : a.position - b.position;
  })[0] ?? null;
}

const plain = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
/** Every typed word has to be in the name, in any order. Names that start with the words come first. */
export function searchExercises(all: Exercise[], { text, muscle, equipment }: { text: string; muscle: string; equipment: string }): Exercise[] {
  const query = plain(text);
  const words = query.split(" ").filter(Boolean);
  const rank = (name: string) => (name.startsWith(query) ? 0 : ` ${name}`.includes(` ${query}`) ? 1 : 2);
  return all
    .map((exercise) => ({ exercise, name: plain(exercise.name) }))
    .filter(({ exercise, name }) =>
      (!muscle || exercise.primary.includes(muscle) || exercise.secondary.includes(muscle)) &&
      (!equipment || exercise.equipment === equipment) &&
      words.every((w) => name.includes(w) || name.replaceAll(" ", "").includes(w)))
    .sort((a, b) =>
      (muscle ? Number(b.exercise.primary.includes(muscle)) - Number(a.exercise.primary.includes(muscle)) : 0) ||
      rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
    .map(({ exercise }) => exercise);
}
