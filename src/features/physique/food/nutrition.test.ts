import { describe, expect, it } from "vitest";
import list from "../../../../docs/data/foods.json";
import { dayToShow, isDate } from "./day";
import { checkFood, countUnit, mealAt, portion, portionText, relog, short, tidy, total, type FoodInput } from "./nutrition";

const food = (name: string) => {
  const row = (list as [string, string, number, number, number, number, number, string][]).find((r) => r[0] === name)!;
  return { unit: row[1], unit_grams: row[2], kcal: row[3], protein: row[4], carbs: row[5], fat: row[6] };
};

describe("portion", () => {
  it("works out nutrition from the food list's values per 100 g", () => {
    expect(portion(food("Whole milk"), 244)).toEqual({ kcal: 149, protein: 7.8, carbs: 11.7, fat: 8.1 });
    expect(portion(food("Idli"), 100).kcal).toBe(138);
    expect(portion(food("Whole milk"), 0)).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
  it("rounds halves up even when the computer stores them slightly low", () => {
    expect(tidy(1.005, 2)).toBe(1.01);
    expect(tidy(0.35, 1)).toBe(0.4);
  });
});

describe("total", () => {
  it("is exactly the sum of the rows shown", () => {
    const rows = [portion(food("Idli"), 100), portion(food("Sambar"), 257), portion(food("Whole milk"), 244), portion(food("Protein powder, whey"), 32)];
    expect(rows.map((r) => r.kcal)).toEqual([138, 249, 149, 120]);
    expect(total(rows).kcal).toBe(656);
    expect(total(rows).protein).toBe(tidy(rows[0].protein + rows[1].protein + rows[2].protein + rows[3].protein, 1));
  });
  it("adds tenths without leftovers and gives zero for nothing", () => {
    const tenth = { kcal: 1, protein: 0.1, carbs: 0.2, fat: 0.7 };
    expect(total([tenth, tenth, tenth])).toEqual({ kcal: 3, protein: 0.3, carbs: 0.6, fat: 2.1 });
    expect(total([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe("relog", () => {
  const sugar = food("Sugar");
  const log = { grams: 4, ...portion(sugar, 4) };
  it("uses the food list when the food has not changed", () => expect(relog(log, sugar, 100).kcal).toBe(387));
  it("keeps the saved numbers when the food was corrected or deleted", () => {
    expect(relog(log, { ...sugar, kcal: 900 }, 8).kcal).toBe(30);
    expect(relog(log, null, 8).kcal).toBe(30);
  });
  it("changes nothing when the portion stays the same", () => {
    expect(relog(log, { ...sugar, kcal: 900 }, 4)).toEqual(portion(sugar, 4));
  });
});

describe("portion text", () => {
  it("uses units when they come out even", () => {
    expect(portionText(100, { unit: "idli", unit_grams: 25 })).toBe("4 idlis");
    expect(portionText(122, { unit: "cup", unit_grams: 244 })).toBe("0.5 cup");
    expect(portionText(80.52, { unit: "cup", unit_grams: 244 })).toBe("0.33 cup");
  });
  it("uses grams for anything else", () => {
    expect(portionText(101, { unit: "idli", unit_grams: 25.3 })).toBe("101 g");
    expect(portionText(150, { unit: "100 g", unit_grams: 100 })).toBe("150 g");
    expect(portionText(150, null)).toBe("150 g");
  });
  it("makes plain plurals", () => {
    expect([[2, "glass"], [2, "sandwich"], [2, "patty"], [2, "medium"], [2, "half"], [1, "slice"], [3, "tray"]].map(([n, u]) => countUnit(n as number, u as string)))
      .toEqual(["2 glasses", "2 sandwiches", "2 patties", "2 medium", "2 halves", "1 slice", "3 trays"]);
    expect(short(1250.456, 1)).toBe("1,250.5");
  });
});

describe("checkFood", () => {
  const good: FoodInput = { name: "  Oat   bar ", unit: "bar", unitGrams: 40, kcal: 400, protein: 10, carbs: 60, fat: 12, barcode: null };
  it("tidies a good food", () => {
    expect(checkFood(good)).toEqual({ values: { name: "Oat bar", unit: "bar", unit_grams: 40, kcal: 400, protein: 10, carbs: 60, fat: 12, barcode: null } });
  });
  it.each<[string, Partial<FoodInput>]>([
    ["no name", { name: " " }], ["no unit", { unit: "" }], ["no weight", { unitGrams: 0 }], ["missing number", { fat: NaN }],
    ["negative", { carbs: -1 }], ["more than pure fat", { kcal: 2000 }], ["over 100 g in 100 g", { protein: 60, carbs: 60 }],
  ])("refuses %s", (_, change) => expect(checkFood({ ...good, ...change })).toHaveProperty("problem"));
});

describe("days and meals", () => {
  it("knows real dates", () => {
    expect(["2027-02-12", "2028-02-29", "2027-02-29", "2027-13-01", "2027-2-1", undefined, ["2027-02-12"]].map(isDate)).toEqual([true, true, false, false, false, false, false]);
  });
  it("shows today for a missing, wrong or future date", () => {
    expect(dayToShow("2027-02-11", "2027-02-12")).toBe("2027-02-11");
    for (const wrong of [undefined, "nonsense", "2027-02-30", "2027-02-13"]) expect(dayToShow(wrong, "2027-02-12")).toBe("2027-02-12");
  });
  it("picks a meal from the time", () => {
    expect([8, 12, 17, 20].map((h) => mealAt(h * 60))).toEqual(["breakfast", "lunch", "snack", "dinner"]);
  });
});
