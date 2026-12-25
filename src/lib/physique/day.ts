import "server-only";
import { addDays, type DateString } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { targetOn } from "@/lib/rules/physique";

// What Physique Today and Home both show, read from the saved logs.
const sum = <K extends string>(rows: Record<K, number>[], key: K) => rows.reduce((total, row) => total + row[key], 0);
/** One decimal, so adding many portions does not show 13.299999. */
const tidy = (n: number) => Math.round(n * 10 + 1e-7) / 10;

/** A day's calories, protein, carbs and fat. Without a date it reads today. */
export async function readDayNutrition(date?: DateString) {
  const { db } = await requireUser();
  const day = date ?? (await getNow()).today;
  const rows = await db.from("food_logs").select("kcal, protein, carbs, fat").eq("date", day).then(must);
  return { kcal: Math.round(sum(rows, "kcal")), protein: tidy(sum(rows, "protein")), carbs: tidy(sum(rows, "carbs")), fat: tidy(sum(rows, "fat")) };
}

/** A day's water in fluid ounces. Without a date it reads today. */
export async function readDayWater(date?: DateString): Promise<number> {
  const { db } = await requireUser();
  const day = date ?? (await getNow()).today;
  return sum(await db.from("water_logs").select("ounces").eq("date", day).then(must), "ounces");
}

export async function readTarget(date: DateString) {
  const { db } = await requireUser();
  return targetOn(await db.from("targets").select("*").lte("start_date", date).then(must), date);
}

/** The target each day had, because a change never rewrites the days before it. */
export async function readTargets(dates: DateString[]) {
  const { db } = await requireUser();
  const rows = await db.from("targets").select("*").lte("start_date", dates.reduce((a, b) => (a > b ? a : b))).then(must);
  return new Map(dates.map((date) => [date, targetOn(rows, date)]));
}

/** Weigh-ins from the last `days` days, oldest first. */
export async function readWeights(today: DateString, days: number) {
  const { db } = await requireUser();
  return db.from("body_weights").select("date, weight").gt("date", addDays(today, -days)).lte("date", today).order("date").then(must);
}
