import { describe, expect, it } from "vitest";
import { addDays, dateRange } from "@/lib/dates";
import {
  averageWeight, compareLifts, foodSummary, liftScore, moveCalories, stuckLifts, suggest, targetOn, weeklySets, weeklyWeightChange,
  type CheckInInput, type LiftSet, type Target,
} from ".";

const END = "2027-02-12";
const day = (offset: number) => addDays(END, offset);
const target = (values: Partial<Target> = {}): Target => ({
  id: "t", user_id: "u", created_at: "", updated_at: "", start_date: "2026-12-01", calories: 2650, protein_g: 180, carbs_g: 300, fat_g: 80,
  water_oz: 100, phase: "recomp", reason: "", ...values,
});
const food = (count: number, kcal = 2640) => dateRange(day(-13), count).map((date) => ({ date, kcal, protein: 178 }));
/** The same weight all week, so the averages are exact. */
const weighIns = (first: number, second: number, firstCount = 7, secondCount = 7) => [
  ...dateRange(day(-13), firstCount).map((date) => ({ date, weight: first })),
  ...dateRange(day(-6), secondCount).map((date) => ({ date, weight: second })),
];
const set = (exerciseId: string, offset: number, weight: number, reps = 5): LiftSet =>
  ({ exerciseId, name: exerciseId, date: day(offset), weight, reps, muscle: "chest" });
/** A good two weeks: enough logs, no pain, weight and waist steady. */
const input = (values: Partial<CheckInInput> = {}): CheckInInput => ({
  periodEnd: END, target: target(), foodLogs: food(14), weights: weighIns(200, 200), lifts: [], pain: false, waist: 33, previousWaist: 33, ...values,
});
const unchanged = { calories: 2650, protein_g: 180, carbs_g: 300, fat_g: 80 };

describe("rule 1, not enough logged", () => {
  it("needs food on 10 of 14 days", () => {
    expect(suggest(input({ foodLogs: food(9) }))).toMatchObject({ rule: 1, ...unchanged, title: "Keep 2,650 kcal" });
    expect(suggest(input({ foodLogs: food(9) })).reason).toContain("9 of 14 days");
    expect(suggest(input({ foodLogs: food(10) })).rule).toBe(6);
  });
  it("counts days, not entries, and ignores days outside the period", () => {
    const foodLogs = [...food(9), ...food(9), { date: day(-14), kcal: 2000, protein: 1 }, { date: day(1), kcal: 2000, protein: 1 }];
    expect(suggest(input({ foodLogs })).rule).toBe(1);
  });
  it("needs 3 weigh-ins in each week", () => {
    expect(suggest(input({ weights: weighIns(200, 200, 2, 7) })).rule).toBe(1);
    expect(suggest(input({ weights: weighIns(200, 200, 7, 2) })).rule).toBe(1);
    expect(suggest(input({ weights: weighIns(200, 200, 3, 3) })).rule).toBe(6);
  });
  it("comes before every other rule and works with nothing logged", () => {
    expect(suggest(input({ foodLogs: food(9), pain: true, weights: weighIns(200, 190) })).rule).toBe(1);
    expect(suggest(input({ foodLogs: [], weights: [] }))).toMatchObject({ rule: 1, ...unchanged });
  });
});

describe("rule 2, a lighter week", () => {
  const twoLifts = (now: number) => ["a", "b"].flatMap((id) => [set(id, -20, 100), set(id, -3, now)]);
  it("pain keeps calories, even when losing too fast", () => {
    const result = suggest(input({ pain: true, weights: weighIns(200, 190) }));
    expect(result).toMatchObject({ rule: 2, ...unchanged });
    expect(result.reason).toContain("lighter week");
  });
  it("needs 2 main lifts down by more than 5%", () => {
    expect(suggest(input({ lifts: twoLifts(94.9) })).rule).toBe(2);
    expect(suggest(input({ lifts: twoLifts(95) })).rule).toBe(6);
    expect(suggest(input({ lifts: twoLifts(90).slice(0, 2) })).rule).toBe(6);
  });
  it("ignores lifts with no earlier result", () => {
    expect(suggest(input({ lifts: [set("a", -3, 50), set("b", -3, 50)] })).rule).toBe(6);
  });
});

describe("rules 3 and 4, the pace", () => {
  it("adds 150 kcal of carbs when losing more than 0.5% a week", () => {
    const result = suggest(input({ weights: weighIns(200, 198.9) }));
    expect(result).toMatchObject({ rule: 3, calories: 2800, protein_g: 180, carbs_g: 337, fat_g: 80, title: "2,650 to 2,800 kcal" });
  });
  it("stops at 2,900", () => {
    const at = (calories: number) => suggest(input({ weights: weighIns(200, 198), target: target({ calories }) }));
    expect(at(2750)).toMatchObject({ rule: 3, calories: 2900, carbs_g: 337 });
    expect(at(2800)).toMatchObject({ rule: 3, calories: 2900, carbs_g: 325 });
    expect(at(2800).reason).toContain("adds 100 kcal instead of 150");
    expect(at(2900)).toMatchObject({ rule: 3, calories: 2900, carbs_g: 300, title: "Keep 2,900 kcal" });
    expect(at(2900).reason).toContain("nothing changes");
    expect(at(3000).calories).toBe(3000);
  });
  it("keeps everything from exactly 0.25% to exactly 0.5%", () => {
    for (const weight of [199.5, 199.2, 199]) expect(suggest(input({ weights: weighIns(200, weight) }))).toMatchObject({ rule: 4, ...unchanged });
    expect(suggest(input({ weights: weighIns(200, 198.99) })).rule).toBe(3);
    expect(suggest(input({ weights: weighIns(200, 199.51) })).rule).toBe(6);
  });
});

describe("rules 5 and 6, the waist decides", () => {
  it("keeps everything when the waist is down 0.25 inch or more", () => {
    // 33.4 - 33.15 is 0.24999999999999289 in computer arithmetic.
    for (const [previousWaist, waist] of [[33.25, 33], [33.4, 33.15], [34, 33]]) {
      expect(suggest(input({ previousWaist, waist }))).toMatchObject({ rule: 5, ...unchanged });
    }
  });
  it("removes 150 kcal of carbs when the waist is not down", () => {
    const result = suggest(input({ weights: weighIns(200, 199.8) }));
    expect(result).toMatchObject({ rule: 6, calories: 2500, protein_g: 180, carbs_g: 263, fat_g: 80, title: "2,650 to 2,500 kcal" });
    expect(result.reason).toBe("You averaged 2,640 kcal. Weight fell 0.1% a week, under the 0.25% target, and your waist held steady.");
    expect(suggest(input({ previousWaist: 33.2, waist: 33 })).reason).toContain("down only 0.2 in");
    expect(suggest(input({ previousWaist: 33, waist: 33.5 })).reason).toContain("up 0.5 in");
  });
  it("treats weight going up like losing too slowly", () => {
    expect(suggest(input({ weights: weighIns(200, 201) }))).toMatchObject({ rule: 6, calories: 2500 });
    expect(suggest(input({ weights: weighIns(200, 201) })).reason).toContain("Weight rose 0.5% a week");
    expect(suggest(input({ weights: weighIns(200, 201), previousWaist: 34 })).rule).toBe(5);
  });
  it("stops at 2,400", () => {
    const at = (calories: number) => suggest(input({ target: target({ calories }) }));
    expect(at(2550)).toMatchObject({ rule: 6, calories: 2400 });
    expect(at(2500)).toMatchObject({ rule: 6, calories: 2400, carbs_g: 275 });
    expect(at(2500).reason).toContain("removes 100 kcal instead of 150");
    expect(at(2400)).toMatchObject({ rule: 6, calories: 2400, carbs_g: 300, title: "Keep 2,400 kcal" });
    expect(at(2400).reason).toContain("nothing changes");
    expect(at(2300).calories).toBe(2300);
  });
  it("removes nothing on a guess when a waist measurement is missing", () => {
    expect(suggest(input({ previousWaist: null }))).toMatchObject({ rule: 6, ...unchanged });
    expect(suggest(input({ previousWaist: null })).reason).toContain("no earlier waist");
    expect(suggest(input({ waist: null }))).toMatchObject({ rule: 6, ...unchanged });
  });
});

it("maintenance keeps calories whatever the pace, but still asks for logs and rest", () => {
  const steady = target({ phase: "maintenance", calories: 2900 });
  expect(suggest(input({ target: steady }))).toMatchObject({ rule: null, calories: 2900 });
  expect(suggest(input({ target: steady, pain: true })).rule).toBe(2);
  expect(suggest(input({ target: steady, foodLogs: [] })).rule).toBe(1);
});

describe("moving calories", () => {
  it("rounds half a gram toward no change, so up and down cancel out", () => {
    const down = moveCalories(unchanged, 2500);
    expect(down.carbs_g).toBe(263);
    expect(moveCalories(down, 2650)).toEqual(unchanged);
    expect(moveCalories(unchanged, 2650)).toEqual(unchanged);
    expect(moveCalories(unchanged, 2900).carbs_g).toBe(362);
  });
  it("uses fat only when carbs would go below zero", () => {
    expect(moveCalories({ ...unchanged, carbs_g: 37 }, 2500)).toMatchObject({ carbs_g: 0, fat_g: 80 });
    // 27 g of carbs are missing: 108 kcal, or 12 g of fat.
    expect(moveCalories({ ...unchanged, carbs_g: 10 }, 2500)).toMatchObject({ carbs_g: 0, fat_g: 68, protein_g: 180 });
    expect(moveCalories({ ...unchanged, carbs_g: 0, fat_g: 5 }, 2400)).toMatchObject({ carbs_g: 0, fat_g: 0 });
  });
});

describe("weight for Home", () => {
  it("averages the 7 days ending on the date", () => {
    const weights = [{ date: day(-7), weight: 100 }, { date: day(-6), weight: 170 }, { date: END, weight: 180 }, { date: day(1), weight: 500 }];
    expect(averageWeight(weights, END)).toBe(175);
    expect(averageWeight([], END)).toBeNull();
  });
  it("compares with the week before, or gives null", () => {
    expect(weeklyWeightChange(weighIns(200, 199), END)).toEqual({ average: 199, previous: 200, lbs: -1, percent: -0.5 });
    expect(weeklyWeightChange(weighIns(200, 199, 7, 0), END)).toBeNull();
    expect(weeklyWeightChange(weighIns(200, 199, 0, 7), END)).toBeNull();
  });
});

it("food averages leave out the unfinished check-in day but count it as logged", () => {
  const logs = [{ date: day(-1), kcal: 1500, protein: 100 }, { date: day(-1), kcal: 1000, protein: 80 }, { date: END, kcal: 300, protein: 10 }];
  expect(foodSummary(logs, END)).toEqual({ daysLogged: 2, kcal: 2500, protein: 180 });
  expect(foodSummary([], END)).toEqual({ daysLogged: 0, kcal: null, protein: null });
});

describe("lifts", () => {
  it("compares best sets by weight × (1 + reps ÷ 30)", () => {
    expect(liftScore({ weight: 90, reps: 10 })).toBe(120);
    const [result] = compareLifts([set("a", -20, 100, 5), set("a", -14, 90, 10), set("a", -13, 100, 11), set("a", 0, 110, 1)], END);
    expect(result).toMatchObject({ best: { weight: 100, reps: 11 }, previous: { weight: 90, reps: 10 } });
    expect(result.changePercent).toBeCloseTo((100 * (1 + 11 / 30) / 120 - 1) * 100, 4);
  });
  it("compares bodyweight lifts by reps, and never against a weighted one", () => {
    expect(compareLifts([set("a", -20, 0, 10), set("a", -1, 0, 6)], END)[0].changePercent).toBe(-10);
    expect(compareLifts([set("a", -20, 0, 10), set("a", -1, 25, 6)], END)[0].changePercent).toBeNull();
    expect(compareLifts([set("a", -1, 100, 0)], END)[0].best).toBeNull();
  });
  it("calls a lift stuck after 3 sessions without a new best", () => {
    const sessions = (...weights: number[]) => weights.map((w, i) => set("a", -1 - 3 * (weights.length - 1 - i), w));
    expect(stuckLifts(sessions(100, 100), END)).toEqual([]);
    expect(stuckLifts(sessions(100, 100, 100), END)).toEqual([{ name: "a", muscle: "chest", sessions: 3 }]);
    expect(stuckLifts(sessions(90, 100, 95, 100, 98), END)[0].sessions).toBe(4);
    expect(stuckLifts(sessions(100, 100, 105), END)).toEqual([]);
    // Several sets on one day are one session, and a lift not done lately is left alone.
    expect(stuckLifts([set("a", -1, 100), set("a", -1, 100), set("a", -1, 100)], END)).toEqual([]);
    expect(stuckLifts([-26, -22, -18].map((d) => set("a", d, 100)), END)).toEqual([]);
  });
  it("counts weekly sets: 1 for primary muscles, 0.5 for secondary", () => {
    const sets = [-14, -13, -1, 0].map((offset) => ({ date: day(offset), primary: ["chest"], secondary: ["triceps"] }));
    expect(weeklySets(sets, END)).toEqual([{ muscle: "chest", sets: 1.5 }, { muscle: "triceps", sets: 0.75 }]);
  });
});

it("a day's target is the latest one starting on or before it, newest first", () => {
  const rows = [target({ id: "old" }), target({ id: "a", start_date: END, created_at: "1" }), target({ id: "b", start_date: END, created_at: "2" })];
  expect(targetOn(rows, END)?.id).toBe("b");
  expect(targetOn(rows, day(-1))?.id).toBe("old");
  expect(targetOn(rows, "2026-01-01")).toBeNull();
});
