import "server-only";
import { addDays, type DateString } from "@/lib/dates";
import { check, must } from "@/lib/db/result";
import type { Row } from "@/lib/db/rows";
import type { Db } from "@/lib/db/server";
import {
  averageWeight, checkInSettings, compareLifts, foodSummary, stuckLifts, suggest, weeklySets, weeklyWeightChange,
  type CheckInInput, type CheckInSuggestion, type Target,
} from "@/lib/rules/physique";

export const PHOTO_BUCKET = "progress-photos";
/** Links to photos stop working after this many seconds. */
export const PHOTO_LINK_SECONDS = 60;
const { periodDays, mainLifts } = checkInSettings;

export type CheckIn = Row<"check_ins">;
export type PhotoView = { id: string; angle: Row<"progress_photos">["angle"]; url: string };
export const periodStart = (end: DateString) => addDays(end, 1 - periodDays);

export const loadTarget = (db: Db, today: DateString): Promise<Target> =>
  Promise.resolve(db.from("targets").select("*").lte("start_date", today)
    .order("start_date", { ascending: false }).order("created_at", { ascending: false }).limit(1).single().then(must));

/** Everything the logs say about the 14 days ending on a date. */
export async function loadPeriod(db: Db, periodEnd: DateString) {
  const start = periodStart(periodEnd);
  const [foodLogs, weights, sets, workouts] = await Promise.all([
    db.from("food_logs").select("date, kcal, protein").gte("date", start).lte("date", periodEnd).then(must),
    db.from("body_weights").select("date, weight").gte("date", start).lte("date", periodEnd).then(must),
    db.from("workout_sets")
      .select("weight, reps, workouts!inner(date), exercises!inner(id, slug, name, primary_muscles, secondary_muscles)")
      .eq("done", true).not("workouts.finished_at", "is", null).gte("workouts.date", addDays(start, -periodDays)).lte("workouts.date", periodEnd).then(must),
    db.from("workouts").select("id").not("finished_at", "is", null).gte("date", start).lte("date", periodEnd).then(must),
  ]);
  const lifts = sets.filter((s) => (mainLifts as readonly string[]).includes(s.exercises.slug)).map((s) => ({
    exerciseId: s.exercises.id, name: s.exercises.name, date: s.workouts.date,
    weight: s.weight ?? 0, reps: s.reps ?? 0, muscle: s.exercises.primary_muscles[0],
  }));
  return {
    input: { periodEnd, foodLogs, weights, lifts },
    stats: {
      food: foodSummary(foodLogs, periodEnd),
      weight: averageWeight(weights, periodEnd),
      weightChange: weeklyWeightChange(weights, periodEnd),
      workouts: workouts.length,
      lifts: compareLifts(lifts, periodEnd).filter((l) => l.best),
      stuck: stuckLifts(lifts, periodEnd),
      weeklySets: weeklySets(sets.map((s) => ({ date: s.workouts.date, primary: s.exercises.primary_muscles, secondary: s.exercises.secondary_muscles })), periodEnd),
      hasLogs: foodLogs.length + weights.length + sets.length + workouts.length > 0,
    },
  };
}
export type Period = Awaited<ReturnType<typeof loadPeriod>>;
export type Stats = Period["stats"];

/** The waist from the latest answered check-in before a date. */
export async function loadPreviousWaist(db: Db, before: DateString): Promise<number | null> {
  const row = await db.from("check_ins").select("waist_in").lt("period_end", before).not("waist_in", "is", null).not("suggestion", "is", null)
    .order("period_end", { ascending: false }).limit(1).maybeSingle().then(check);
  return row?.waist_in ?? null;
}

export const suggestFor = (period: Period, checkIn: Pick<CheckIn, "pain" | "waist_in">, previousWaist: number | null, target: CheckInInput["target"]) =>
  suggest({ ...period.input, target, pain: checkIn.pain, waist: checkIn.waist_in, previousWaist });

/** What was saved with a check-in. Empty until its questions are answered. */
export const savedSuggestion = (checkIn: CheckIn) => checkIn.suggestion as CheckInSuggestion | null;

/**
 * Where things stand today. A check-in without an answer or a decision stays open until the next one is due.
 * open: the check-in being filled in or decided. latest: the newest answered one. due: the next date, null before the first.
 */
export function standing(checkIns: CheckIn[], today: DateString) {
  const newestFirst = [...checkIns].sort((a, b) => b.period_end.localeCompare(a.period_end));
  const open = newestFirst.find((c) => !c.decision && c.period_end <= today && today < addDays(c.period_end, periodDays)) ?? null;
  const latest = newestFirst.find((c) => c.suggestion) ?? null;
  const due = latest && addDays(latest.period_end, periodDays);
  const mode = open?.suggestion ? "decide" as const : !due || due <= today ? "answer" as const : "wait" as const;
  return { open, latest, due, mode };
}

export async function loadPhotos(db: Db, checkInId: string): Promise<PhotoView[]> {
  const rows = await db.from("progress_photos").select("id, angle, storage_path").eq("check_in_id", checkInId).then(must);
  if (!rows.length) return [];
  const links = must(await db.storage.from(PHOTO_BUCKET).createSignedUrls(rows.map((r) => r.storage_path), PHOTO_LINK_SECONDS));
  return rows.map((r) => ({ id: r.id, angle: r.angle, url: links.find((l) => l.path === r.storage_path)?.signedUrl ?? "" }));
}
