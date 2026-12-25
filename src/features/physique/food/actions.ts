"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import type { DateString } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError } from "@/lib/db/result";
import { requireUser, type Db } from "@/lib/db/server";
import { foodAiProvider, identifyFood } from "./ai";
import { MAX_NOTE, type SeenFood } from "./ai/types";
import { parseBarcode } from "./barcode";
import { isDate } from "./day";
import { checkFood, isMeal, MAX_GRAMS, pickNutrition, portion, relog, roundGrams, type Food, type FoodInput, type FoodLog, type Meal } from "./nutrition";
import { lookUpProduct, readProduct, type Lookup } from "./open-food-facts";
import { readSavedMeals } from "./queries";
import { dishWords, matchDish, rankFoods, searchWords } from "./search";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const refresh = () => revalidatePath("/", "layout");

function checkId(id: unknown): string {
  if (typeof id !== "string" || !uuid.test(id)) throw new UserError("That is not there any more. Refresh the page.");
  return id;
}
function checkMeal(meal: unknown): Meal {
  if (!isMeal(meal)) throw new UserError("Pick a meal.");
  return meal;
}
function checkGrams(grams: unknown): number {
  if (typeof grams !== "number" || !Number.isFinite(grams) || roundGrams(grams) <= 0) throw new UserError("Enter a portion above 0.");
  if (grams > MAX_GRAMS) throw new UserError("That portion is over 5,000 g. Check the number.");
  return roundGrams(grams);
}
/** The day to log to. No date means today by the server's clock, so a page left open past midnight still logs to the right day. */
async function checkDate(date: unknown): Promise<DateString> {
  const { today } = await getNow();
  if (date === undefined || date === null) return today;
  if (!isDate(date)) throw new UserError("That date does not exist.");
  if (date > today) throw new UserError("Pick today or a day before it.");
  return date;
}
async function findFood(db: Db, id: unknown): Promise<Food> {
  const food = await db.from("foods").select("*").eq("id", checkId(id)).maybeSingle().then(check);
  if (!food) throw new UserError("That food was deleted. Search for another one.");
  return food;
}

// Logging ---------------------------------------------------------------------

export async function addFood(input: { foodId: string; grams: number; meal: Meal; date?: DateString; barcode?: boolean }) {
  return runAction(async () => {
    const { db } = await requireUser();
    const [grams, meal, date] = [checkGrams(input.grams), checkMeal(input.meal), await checkDate(input.date)];
    const food = await findFood(db, input.foodId);
    const log = await db.from("food_logs").insert({
      date, meal, food_id: food.id, food_name: food.name, grams, ...portion(food, grams), entry_method: input.barcode ? "barcode" : "search",
    }).select("*").single().then(must);
    refresh();
    return log;
  });
}

export async function changeLog(input: { id: string; grams: number; meal: Meal }) {
  return runAction(async () => {
    const { db } = await requireUser();
    const [id, grams, meal] = [checkId(input.id), checkGrams(input.grams), checkMeal(input.meal)];
    const log = await db.from("food_logs").select("*, foods(*)").eq("id", id).maybeSingle().then(check);
    if (!log) throw new UserError("That food is not in this day any more. Refresh the page.");
    await db.from("food_logs").update({ meal, grams, ...relog(log, log.foods, grams) }).eq("id", id).then(check);
    refresh();
    return null;
  });
}

/** Deletes logged foods and returns them, so undo can put them back. */
export async function removeLogs(ids: string[]) {
  return runAction(async () => {
    const { db } = await requireUser();
    if (!Array.isArray(ids) || !ids.length || ids.length > 100) throw new UserError("Pick a food to delete.");
    const rows = await db.from("food_logs").delete().in("id", ids.map(checkId)).select("*").then(must);
    refresh();
    return rows;
  });
}

/** Undo for a delete. Row level security and the table's own checks refuse anything that is not a valid row of this user. */
export async function restoreLogs(rows: FoodLog[]) {
  return runAction(async () => {
    const { db } = await requireUser();
    if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw new UserError("There is nothing to put back.");
    const wanted = rows.flatMap((r) => (r.food_id ? [checkId(r.food_id)] : []));
    const known = new Set(wanted.length ? (await db.from("foods").select("id").in("id", wanted).then(must)).map((f) => f.id) : []);
    const back = await Promise.all(rows.map(async (r) => ({
      id: checkId(r.id), created_at: r.created_at, date: await checkDate(r.date), meal: checkMeal(r.meal),
      food_id: r.food_id && known.has(r.food_id) ? r.food_id : null, food_name: String(r.food_name), grams: checkGrams(r.grams),
      ...pickNutrition(r), entry_method: r.entry_method,
    })));
    await db.from("food_logs").upsert(back, { onConflict: "id", ignoreDuplicates: true }).then(check);
    refresh();
    return null;
  });
}

// Finding and keeping foods -----------------------------------------------------

export type SearchResult = { foods: Food[]; recent: Food[]; own: Food[] };

/** With words: the best matches. Without: foods logged lately and Shyam's own foods. */
export async function searchFoods(query: string) {
  return runAction(async (): Promise<SearchResult> => {
    const { db, userId } = await requireUser();
    const text = typeof query === "string" ? query.slice(0, 200) : "";
    const words = searchWords(text);
    if (words.length) {
      // The shared list and own foods are read apart, so a long list can never push own foods past the row limit.
      const find = (own: boolean) => {
        let request = db.from("foods").select("*");
        request = own ? request.eq("owner_id", userId) : request.is("owner_id", null);
        for (const word of words) request = request.ilike("name", `%${word}%`);
        return request.order("name").limit(1000).then(must);
      };
      const [shared, own] = await Promise.all([find(false), find(true)]);
      return { foods: rankFoods([...own, ...shared], text), recent: [], own: [] };
    }
    if (text.trim()) return { foods: [], recent: [], own: [] };
    const [logs, own] = await Promise.all([
      db.from("food_logs").select("foods(*)").not("food_id", "is", null).order("created_at", { ascending: false }).limit(100).then(must),
      db.from("foods").select("*").eq("owner_id", userId).order("name").limit(1000).then(must),
    ]);
    const recent = new Map(logs.flatMap((l) => (l.foods ? [[l.foods.id, l.foods] as const] : [])));
    const lately = [...recent.values()].slice(0, 8);
    return { foods: [], recent: lately, own: own.filter((food) => !lately.some((r) => r.id === food.id)) };
  });
}

/** Adds an own food, or changes one when there is an id. Nutrition is per 100 g. */
export async function saveFood(input: FoodInput & { id?: string }) {
  return runAction(async () => {
    const { db, userId } = await requireUser();
    const barcode = input.barcode ? parseBarcode(input.barcode) : null;
    const checked = checkFood({ ...input, barcode });
    if ("problem" in checked) throw new UserError(checked.problem);
    const food = input.id
      ? await db.from("foods").update(checked.values).eq("id", checkId(input.id)).eq("owner_id", userId).select("*").maybeSingle().then(check)
      : await db.from("foods").insert({ ...checked.values, owner_id: userId, source: barcode ? "open_food_facts" : "own" }).select("*").single().then(must);
    if (!food) throw new UserError("That food was deleted. Search for another one.");
    refresh();
    return food;
  });
}

export async function deleteFood(id: string) {
  return runAction(async () => {
    const { db, userId } = await requireUser();
    await db.from("foods").delete().eq("id", checkId(id)).eq("owner_id", userId).then(check);
    refresh();
    return null;
  });
}

export type BarcodeResult = { status: "own"; food: Food } | Lookup;

/** Finds a barcode in Shyam's own foods first, then in Open Food Facts. Nothing is saved here. */
export async function findBarcode(text: string, shortUs = false) {
  return runAction(async (): Promise<BarcodeResult> => {
    const { db, userId } = await requireUser();
    const barcode = parseBarcode(text, { shortUs: shortUs === true });
    if (!barcode) throw new UserError("That barcode does not look right. Check the digits and try again.");
    const own = await db.from("foods").select("*").eq("owner_id", userId).eq("barcode", barcode)
      .order("updated_at", { ascending: false }).limit(1).then(must);
    if (own.length) return { status: "own", food: own[0] };
    if (process.env.NODE_ENV !== "production") {
      // Browser tests set the clock and may set a made-up answer. They never reach the real service.
      const jar = await cookies();
      const answer = jar.get("test-product")?.value;
      if (answer) return readProduct(JSON.parse(decodeURIComponent(answer)), barcode);
      if (jar.has("test-now")) return { status: "unavailable" };
    }
    return lookUpProduct(barcode);
  });
}

// Food photos -------------------------------------------------------------------

export type SeenDish = SeenFood & { /** Set only when the food list has a food with every word. */ match: Food | null; others: Food[] };
export type PhotoResult = { status: "found"; dishes: SeenDish[]; /** Cooking oil, which a photo cannot show. */ oil: Food | null } | { status: "nothing" | "off" | "unavailable" };

/** Asks the AI what is on the plate and looks each name up in the food list. The photo is not kept, and nothing is saved here. */
export async function identifyPhoto(form: FormData) {
  return runAction(async (): Promise<PhotoResult> => {
    const { db } = await requireUser();
    const [photo, note] = [form.get("photo"), form.get("note")];
    if (!(photo instanceof File) || photo.size === 0 || photo.size > 5_000_000) throw new UserError("That photo did not work. Try another one.");
    const bytes = new Uint8Array(await photo.arrayBuffer());
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new UserError("That photo did not work. Try another one.");
    if (!(await foodAiProvider())) return { status: "off" };
    let seen: SeenFood[];
    try {
      seen = await identifyFood(bytes, typeof note === "string" ? note.trim().slice(0, MAX_NOTE) : "");
    } catch (error) {
      // Only the reason goes in the log. The photo, the note and the key never do.
      console.error("Food photo:", error instanceof SyntaxError ? "The answer was not JSON." : error instanceof Error ? error.message : "failed");
      return { status: "unavailable" };
    }
    if (!seen.length) return { status: "nothing" };
    const oil = await db.from("foods").select("*").is("owner_id", null).eq("name", "Olive or cooking oil").maybeSingle().then(check);
    const dishes = await Promise.all(seen.map(async (dish): Promise<SeenDish> => {
      const words = dishWords(dish.name);
      if (!words.length) return { ...dish, match: null, others: [] };
      // Words hold only letters and digits, so they are safe in this pattern.
      // Foods with every word are read first, so a long list can never push the right one past the row limit.
      let every = db.from("foods").select("*");
      for (const word of words) every = every.ilike("name", `%${word}%`);
      const full = matchDish(await every.limit(1000).then(must), dish.name);
      if (full.match) return { ...dish, ...full };
      const foods = await db.from("foods").select("*").or(words.map((w) => `name.ilike.%${w}%`).join(",")).limit(1000).then(must);
      return { ...dish, ...matchDish(foods, dish.name) };
    }));
    return { status: "found", dishes, oil };
  });
}

/** Logs the foods confirmed after a photo, all or none. The numbers come from the food list. Returns the new ids for undo. */
export async function addPhotoFoods(input: { items: { foodId: string; grams: number }[]; meal: Meal; date?: DateString }) {
  return runAction(async () => {
    const { db } = await requireUser();
    if (!Array.isArray(input.items) || !input.items.length || input.items.length > 30) throw new UserError("Add at least one food.");
    const [meal, date] = [checkMeal(input.meal), await checkDate(input.date)];
    const rows = await Promise.all(input.items.map(async (item) => {
      const [food, grams] = [await findFood(db, item.foodId), checkGrams(item.grams)];
      return { date, meal, food_id: food.id, food_name: food.name, grams, ...portion(food, grams), entry_method: "photo" as const };
    }));
    const added = await db.from("food_logs").insert(rows).select("id").then(must);
    refresh();
    return added.map((r) => r.id);
  });
}

// Saved meals -------------------------------------------------------------------

export async function listSavedMeals() {
  return runAction(readSavedMeals);
}

/** Makes a saved meal, or replaces the name and foods of one when there is an id. */
export async function saveMeal(input: { id?: string; name: string; items: { foodId: string; grams: number }[] }) {
  return runAction(async () => {
    const { db } = await requireUser();
    const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
    if (!name) throw new UserError("Give the meal a name.");
    if (name.length > 100) throw new UserError("Use a shorter name, up to 100 letters.");
    if (!Array.isArray(input.items) || !input.items.length) throw new UserError("Add at least one food.");
    if (input.items.length > 50) throw new UserError("A saved meal holds up to 50 foods.");
    const items = input.items.map((i) => ({ food_id: checkId(i.foodId), grams: checkGrams(i.grams) }));
    const oldId = input.id === undefined ? null : checkId(input.id);
    const meal = oldId
      ? await db.from("saved_meals").update({ name }).eq("id", oldId).select("id").maybeSingle().then(check)
      : await db.from("saved_meals").insert({ name }).select("id").single().then(must);
    if (!meal) throw new UserError("That saved meal was deleted.");
    // New rows go in before old ones go out, so a lost connection never empties the meal.
    const old = await db.from("saved_meal_items").select("id").eq("saved_meal_id", meal.id).then(must);
    const added = await db.from("saved_meal_items").insert(items.map((i) => ({ ...i, saved_meal_id: meal.id })));
    if (added.error) {
      if (!oldId) await db.from("saved_meals").delete().eq("id", meal.id).then(check);
      throw new UserError("One of these foods was deleted. Remove it and save again.");
    }
    if (old.length) await db.from("saved_meal_items").delete().in("id", old.map((o) => o.id)).then(check);
    refresh();
    return null;
  });
}

export async function deleteSavedMeal(id: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    await db.from("saved_meals").delete().eq("id", checkId(id)).then(check);
    refresh();
    return null;
  });
}

/** Logs every food of a saved meal at once. Returns the new ids for undo. */
export async function logSavedMeal(input: { id: string; meal: Meal; date?: DateString }) {
  return runAction(async () => {
    const { db } = await requireUser();
    const [id, meal, date] = [checkId(input.id), checkMeal(input.meal), await checkDate(input.date)];
    const items = await db.from("saved_meal_items").select("grams, foods(*)").eq("saved_meal_id", id).then(must);
    const rows = items.flatMap(({ grams, foods: food }) => food
      ? [{ date, meal, food_id: food.id, food_name: food.name, grams, ...portion(food, grams), entry_method: "saved_meal" as const }] : []);
    if (!rows.length) throw new UserError("This saved meal has no foods left. Edit it to add some.");
    const added = await db.from("food_logs").insert(rows).select("id").then(must);
    refresh();
    return added.map((r) => r.id);
  });
}
