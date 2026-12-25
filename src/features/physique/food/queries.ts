import "server-only";
import type { DateString } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { targetOn } from "@/lib/rules/physique";
import { total, type Food, type FoodLog, type Nutrition } from "./nutrition";

/** A logged food with the food it came from, or null if that food was deleted. */
export type LoggedFood = FoodLog & { foods: Food | null };
export type SavedMeal = { id: string; name: string; items: { id: string; grams: number; food: Food }[] };

/** Everything eaten on a day, in the order it was logged. Foods from one saved meal share a time, so those go by name. */
export async function readFoodLogs(date: DateString): Promise<LoggedFood[]> {
  const { db } = await requireUser();
  return db.from("food_logs").select("*, foods(*)").eq("date", date).order("created_at").order("food_name").order("id").then(must);
}

/** A day's calories, protein, carbs and fat. Without a date it reads today. */
export async function readDayNutrition(date?: DateString): Promise<Nutrition> {
  const { db } = await requireUser();
  const day = date ?? (await getNow()).today;
  return total(await db.from("food_logs").select("kcal, protein, carbs, fat").eq("date", day).then(must));
}

/** A day's water in fluid ounces. Without a date it reads today. */
export async function readDayWater(date?: DateString): Promise<number> {
  const { db } = await requireUser();
  const day = date ?? (await getNow()).today;
  const rows = await db.from("water_logs").select("ounces").eq("date", day).then(must);
  return rows.reduce((sum, row) => sum + row.ounces, 0);
}

export async function readTarget(date: DateString) {
  const { db } = await requireUser();
  return targetOn(await db.from("targets").select("*").lte("start_date", date).then(must), date);
}

export async function readSavedMeals(): Promise<SavedMeal[]> {
  const { db } = await requireUser();
  const rows = await db.from("saved_meals").select("id, name, saved_meal_items(id, grams, created_at, foods(*))").order("name").then(must);
  return rows.map((meal) => ({
    id: meal.id, name: meal.name,
    items: meal.saved_meal_items
      .toSorted((a, b) => a.created_at.localeCompare(b.created_at) || (a.foods?.name ?? "").localeCompare(b.foods?.name ?? ""))
      .flatMap((item) => (item.foods ? [{ id: item.id, grams: item.grams, food: item.foods }] : [])),
  }));
}
