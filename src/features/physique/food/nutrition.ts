import type { Enums, Row } from "@/lib/db/rows";

/** Calories, protein, carbs and fat. Per 100 g for a food, or the total for a portion. */
export type Nutrition = { kcal: number; protein: number; carbs: number; fat: number };
export type Food = Row<"foods">;
export type FoodLog = Row<"food_logs">;
export type Meal = Enums<"meal">;

export const meals: readonly { value: Meal; label: string }[] = [
  { value: "breakfast", label: "Breakfast" }, { value: "lunch", label: "Lunch" },
  { value: "snack", label: "Snack" }, { value: "dinner", label: "Dinner" },
];
export const mealLabel = (meal: Meal) => meals.find((m) => m.value === meal)!.label;
export const isMeal = (value: unknown): value is Meal => meals.some((m) => m.value === value);

/** The meal picked at first, from the time of day in minutes after midnight. */
export function mealAt(minutes: number): Meal {
  if (minutes < 11 * 60) return "breakfast";
  if (minutes < 15 * 60) return "lunch";
  return minutes < 18 * 60 ? "snack" : "dinner";
}

export const MAX_GRAMS = 5000;
/** Grams are kept to 0.01 g, so half units such as 0.33 cup keep their size. */
export const roundGrams = (grams: number) => tidy(grams, 2);
/** Rounds without the surprises of binary fractions: 1.005 gives 1.01. */
export function tidy(value: number, decimals: number): number {
  const scale = 10 ** decimals;
  return Math.round(value * scale + 1e-7) / scale;
}

/**
 * The one place portions are rounded: calories to a whole number, the rest to 0.1 g.
 * Logs store these rounded numbers and every total adds them up, so the rows shown always add up to the total shown.
 */
export function portion(per100: Nutrition, grams: number): Nutrition {
  const of = (value: number, decimals: number) => tidy((value * grams) / 100, decimals);
  return { kcal: of(per100.kcal, 0), protein: of(per100.protein, 1), carbs: of(per100.carbs, 1), fat: of(per100.fat, 1) };
}

export function total(rows: readonly Nutrition[]): Nutrition {
  const sum = (key: keyof Nutrition, decimals: number) => tidy(rows.reduce((all, row) => all + row[key], 0), decimals);
  return { kcal: sum("kcal", 0), protein: sum("protein", 1), carbs: sum("carbs", 1), fat: sum("fat", 1) };
}

export const pickNutrition = ({ kcal, protein, carbs, fat }: Nutrition): Nutrition => ({ kcal, protein, carbs, fat });

/**
 * Nutrition for a logged food after changing its portion. A log keeps the numbers it was saved with, so if the
 * food was corrected or deleted since, the saved numbers are scaled instead of using the new ones.
 */
export function relog(log: Nutrition & { grams: number }, food: Nutrition | null, grams: number): Nutrition {
  if (grams === log.grams) return pickNutrition(log);
  if (food) {
    const now = portion(food, log.grams);
    if (now.kcal === log.kcal && now.protein === log.protein && now.carbs === log.carbs && now.fat === log.fat) return portion(food, grams);
  }
  return portion({ kcal: log.kcal, protein: log.protein, carbs: log.carbs, fat: log.fat }, (grams / log.grams) * 100);
}

/** "2,650" */
export const whole = (value: number) => Math.round(value).toLocaleString("en-US");
/** "1.5", "4", "1,250" */
export const short = (value: number, decimals = 2) => value.toLocaleString("en-US", { maximumFractionDigits: decimals });
/** "655 kcal, 45 g protein" */
export const summary = (n: Nutrition) => `${whole(n.kcal)} kcal, ${whole(n.protein)} g protein`;

/** Foods listed by weight only have "100 g" or "ml" as their unit, so they are entered in grams. */
export const hasUnit = (food: Pick<Food, "unit">) => !/^(\d+\s*)?(g|grams?|ml)$/i.test(food.unit.trim());

const sizes = new Set(["small", "medium", "large"]);
/** "1 cup", "2 cups", "2 medium", "3 small bowls" */
export function countUnit(amount: number, unit: string): string {
  const text = `${short(amount)} `;
  if (amount <= 1 || sizes.has(unit) || /s$/.test(unit) && !/ss$/.test(unit)) return text + unit;
  if (unit === "half") return `${text}halves`;
  if (/(s|sh|ch|x)$/.test(unit)) return `${text}${unit}es`;
  if (/[^aeiou]y$/.test(unit)) return `${text}${unit.slice(0, -1)}ies`;
  return `${text}${unit}s`;
}

/** How a portion reads: in units when it comes out even, otherwise in grams. */
export function portionText(grams: number, food: Pick<Food, "unit" | "unit_grams"> | null): string {
  if (food && hasUnit(food)) {
    const units = tidy(grams / food.unit_grams, 2);
    if (units > 0 && Math.abs(units * food.unit_grams - grams) <= 0.011) return countUnit(units, food.unit);
  }
  return `${short(grams, 1)} g`;
}

export type FoodInput = Nutrition & { name: string; unit: string; unitGrams: number; barcode: string | null };
export type FoodValues = Pick<Food, "name" | "unit" | "unit_grams" | "barcode" | keyof Nutrition>;

/** Checks a food typed by hand. Gives values to save, or a message that says what to fix. Nutrition is per 100 g. */
export function checkFood(input: FoodInput): { values: FoodValues } | { problem: string } {
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  const unit = typeof input.unit === "string" ? input.unit.trim().replace(/\s+/g, " ") : "";
  if (!name) return { problem: "Give the food a name." };
  if (name.length > 200) return { problem: "Use a shorter name, up to 200 letters." };
  if (!unit || unit.length > 40) return { problem: "Name one serving, such as cup or slice." };
  if (!Number.isFinite(input.unitGrams) || input.unitGrams <= 0 || input.unitGrams > MAX_GRAMS) return { problem: "Say how many grams one serving weighs." };
  const { kcal, protein, carbs, fat } = input;
  if ([kcal, protein, carbs, fat].some((n) => !Number.isFinite(n) || n < 0)) return { problem: "Fill in calories, protein, carbs and fat. Use 0 if there is none." };
  if (kcal > 950 || protein + carbs + fat > 105) return { problem: "Those numbers are too high for the weight. Check the grams in one serving." };
  const keep = (n: number) => tidy(n, 4);
  return { values: { name, unit, unit_grams: roundGrams(input.unitGrams), kcal: keep(kcal), protein: keep(protein), carbs: keep(carbs), fat: keep(fat), barcode: input.barcode } };
}
