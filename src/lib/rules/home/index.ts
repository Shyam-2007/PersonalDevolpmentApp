import { addDays, dateOf, dateRange, daysBetween, instantAt, minutesOf, timeToMinutes, weekdayLetter, type DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import { averageWeight } from "@/lib/rules/physique";

// Calorie circle -------------------------------------------------------------
export type Macros = { kcal: number; carbs: number; protein: number; fat: number };
export type Ring = {
  /** Percent of the target, which can be over 100. */
  percent: number;
  /** Parts of the whole circle, 0 to 1. Together never more than 1. */
  parts: { carbs: number; protein: number; fat: number };
  over: number;
};

/** The filled part is calories eaten ÷ target, split by each macro's share of energy (4, 4 and 9 kcal per gram). */
export function calorieRing(eaten: Macros, targetKcal: number): Ring {
  const filled = targetKcal > 0 ? Math.min(1, eaten.kcal / targetKcal) : 0;
  const energy = { carbs: eaten.carbs * 4, protein: eaten.protein * 4, fat: eaten.fat * 9 };
  const total = energy.carbs + energy.protein + energy.fat;
  const part = (kcal: number) => (total > 0 ? (kcal / total) * filled : 0);
  return {
    percent: targetKcal > 0 ? Math.round((eaten.kcal / targetKcal) * 100) : 0,
    parts: { carbs: part(energy.carbs), protein: part(energy.protein), fat: part(energy.fat) },
    over: Math.max(0, Math.round(eaten.kcal) - targetKcal),
  };
}

/** Calories for the 7 days ending today. A day with no food logged is null. */
export function pastWeekCalories(logs: { date: DateString; kcal: number }[], today: DateString) {
  const days = dateRange(addDays(today, -6), 7).map((date) => {
    const own = logs.filter((l) => l.date === date);
    return { date, kcal: own.length ? Math.round(own.reduce((sum, l) => sum + l.kcal, 0)) : null };
  });
  const finished = days.filter((d) => d.date !== today && d.kcal !== null);
  // Today is unfinished, and a day with no food logged says nothing, so neither counts.
  const average = finished.length ? Math.round(finished.reduce((sum, d) => sum + d.kcal!, 0) / finished.length) : null;
  return { days, average };
}

// Sleep ----------------------------------------------------------------------
type SleepLog = Pick<Row<"sleep_logs">, "wake_date" | "asleep_at" | "awake_at">;

/** Turns the two clock times for a wake-up date into instants. Falling asleep after midnight works too. */
export function sleepInstants(wakeDate: DateString, asleep: string, awake: string): { asleepAt: Date; awakeAt: Date } | null {
  if (timeToMinutes(asleep) === timeToMinutes(awake)) return null;
  const sameDay = timeToMinutes(asleep) < timeToMinutes(awake);
  return { asleepAt: instantAt(sameDay ? wakeDate : addDays(wakeDate, -1), asleep), awakeAt: instantAt(wakeDate, awake) };
}

export const minutesSlept = (log: Pick<SleepLog, "asleep_at" | "awake_at">): number =>
  Math.round((Date.parse(log.awake_at) - Date.parse(log.asleep_at)) / 60_000);

export type SleepNight = {
  date: DateString;
  letter: string;
  minutes: number | null;
  /** Minutes from midnight at the start of the wake-up date. Before midnight is negative. */
  from: number;
  to: number;
};
export function sleepWeek(logs: SleepLog[], today: DateString) {
  const nights: SleepNight[] = dateRange(addDays(today, -6), 7).map((date) => {
    const log = logs.find((l) => l.wake_date === date);
    if (!log) return { date, letter: weekdayLetter(date), minutes: null, from: 0, to: 0 };
    return {
      date, letter: weekdayLetter(date), minutes: minutesSlept(log),
      from: daysBetween(date, dateOf(log.asleep_at)) * 1440 + minutesOf(log.asleep_at),
      to: minutesOf(log.awake_at),
    };
  });
  const logged = nights.filter((n) => n.minutes !== null);
  return {
    nights,
    lastNight: nights[6].minutes,
    average: logged.length ? Math.round(logged.reduce((sum, n) => sum + n.minutes!, 0) / logged.length) : null,
  };
}

/** The sleep goal for a day, or null before the first one starts. */
export function sleepGoalOn<T extends Pick<Row<"sleep_goals">, "start_date">>(goals: T[], date: DateString): T | null {
  return goals.filter((g) => g.start_date <= date).sort((a, b) => b.start_date.localeCompare(a.start_date))[0] ?? null;
}

/** "HH:MM" for a time box, in Los Angeles. */
export function timeValue(instant: string): string {
  const m = minutesOf(instant);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

// Weight ----------------------------------------------------------------------
type WeighIn = Pick<Row<"body_weights">, "date" | "weight">;

/** One point a day from the first weigh-in in the range to today: the 7-day average, and that day's weigh-in if there is one. */
export function weightSeries(weights: WeighIn[], today: DateString, days: number) {
  const first = weights.map((w) => w.date).filter((d) => d > addDays(today, -days) && d <= today).sort()[0];
  if (!first) return [];
  const byDate = new Map(weights.map((w) => [w.date, w.weight]));
  return dateRange(first, daysBetween(first, today) + 1).map((date) => ({ date, weight: byDate.get(date) ?? null, average: averageWeight(weights, date) }));
}

/** "0.7 lb down" or "no change" */
export function weightChangeWords(change: number): string {
  const shown = Math.abs(change).toFixed(1);
  return shown === "0.0" ? "no change" : `${shown} lb ${change < 0 ? "down" : "up"}`;
}
