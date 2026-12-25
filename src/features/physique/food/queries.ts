import "server-only";
import type { DateString } from "@/lib/dates";
import { must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import type { Food, FoodLog } from "./nutrition";

/** A logged food with the food it came from, or null if that food was deleted. */
export type LoggedFood = FoodLog & { foods: Food | null };
export type SavedMeal = { id: string; name: string; items: { id: string; grams: number; food: Food }[] };

/** Everything eaten on a day, in the order it was logged. Foods from one saved meal share a time, so those go by name. */
export async function readFoodLogs(date: DateString): Promise<LoggedFood[]> {
  const { db } = await requireUser();
  return db.from("food_logs").select("*, foods(*)").eq("date", date).order("created_at").order("food_name").order("id").then(must);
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
