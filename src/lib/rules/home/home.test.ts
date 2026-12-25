import { describe, expect, test } from "vitest";
import { calorieRing, minutesSlept, pastWeekCalories, sleepGoalOn, sleepInstants, sleepWeek, weightChangeWords, weightSeries } from ".";

const sum = (r: ReturnType<typeof calorieRing>) => r.parts.carbs + r.parts.protein + r.parts.fat;

describe("calorie circle", () => {
  test("splits the eaten part by each macro's share of energy", () => {
    const ring = calorieRing({ kcal: 1000, carbs: 100, protein: 50, fat: 400 / 9 }, 2000);
    expect(ring.percent).toBe(50);
    expect(ring.parts.carbs).toBeCloseTo(0.2);
    expect(ring.parts.protein).toBeCloseTo(0.1);
    expect(ring.parts.fat).toBeCloseTo(0.2);
    expect(ring.over).toBe(0);
  });
  test("over the target the circle stays full and says how far over", () => {
    const ring = calorieRing({ kcal: 3000, carbs: 300, protein: 150, fat: 100 }, 2650);
    expect(sum(ring)).toBeCloseTo(1);
    expect(ring).toMatchObject({ percent: 113, over: 350 });
  });
  test("nothing eaten, or food with no macros, draws nothing", () => {
    expect(sum(calorieRing({ kcal: 0, carbs: 0, protein: 0, fat: 0 }, 2650))).toBe(0);
    expect(sum(calorieRing({ kcal: 50, carbs: 0, protein: 0, fat: 0 }, 2650))).toBe(0);
  });
});

describe("calories in the past 7 days", () => {
  test("the average leaves out today and days with no food", () => {
    const { days, average } = pastWeekCalories([
      { date: "2027-02-12", kcal: 500 }, { date: "2027-02-11", kcal: 2000 }, { date: "2027-02-11", kcal: 600 },
      { date: "2027-02-09", kcal: 2800 }, { date: "2027-02-05", kcal: 9000 }], "2027-02-12");
    expect(average).toBe(2700);
    expect(days.map((d) => d.kcal)).toEqual([null, null, null, 2800, null, 2600, 500]);
  });
  test("an account with no data has no average", () => {
    expect(pastWeekCalories([], "2027-02-12").average).toBeNull();
  });
});

describe("sleep", () => {
  const log = (wake: string, asleep: string, awake: string) => {
    const s = sleepInstants(wake, asleep, awake)!;
    return { wake_date: wake, asleep_at: s.asleepAt.toISOString(), awake_at: s.awakeAt.toISOString() };
  };
  test("a sleep that crosses midnight", () => {
    const night = log("2027-02-12", "22:30", "06:30");
    expect(night.asleep_at).toBe("2027-02-12T06:30:00.000Z"); // 10:30 PM on the 11th
    expect(minutesSlept(night)).toBe(480);
    expect(sleepWeek([night], "2027-02-12").nights[6]).toMatchObject({ from: -90, to: 390 });
  });
  test("a sleep that starts after midnight belongs to the same date", () => {
    const night = log("2027-02-12", "04:00", "11:00");
    expect(minutesSlept(night)).toBe(420);
    expect(sleepWeek([night], "2027-02-12").nights[6]).toMatchObject({ from: 240, to: 660 });
  });
  test("a blank day stays blank and does not lower the average", () => {
    const week = sleepWeek([log("2027-02-12", "22:00", "06:00"), log("2027-02-10", "23:00", "05:00")], "2027-02-12");
    expect(week.nights[5].minutes).toBeNull();
    expect(week.average).toBe(420);
    expect(sleepWeek([], "2027-02-12")).toMatchObject({ average: null, lastNight: null });
  });
  test("the night the clocks go forward is an hour shorter", () => {
    expect(minutesSlept(log("2027-03-14", "22:30", "06:30"))).toBe(420);
  });
  test("the same time twice is refused", () => {
    expect(sleepInstants("2027-02-12", "06:30", "06:30")).toBeNull();
  });
  test("the goal only counts from its start date", () => {
    const goals = [{ start_date: "2027-02-01" }];
    expect(sleepGoalOn(goals, "2027-01-31")).toBeNull();
    expect(sleepGoalOn(goals, "2027-02-01")).toEqual(goals[0]);
  });
});

describe("weight graph", () => {
  test("starts at the first weigh-in and averages only the days that have one", () => {
    const points = weightSeries([{ date: "2027-02-08", weight: 176 }, { date: "2027-02-10", weight: 174 }], "2027-02-12", 50);
    expect(points[0]).toEqual({ date: "2027-02-08", weight: 176, average: 176 });
    expect(points[1]).toEqual({ date: "2027-02-09", weight: null, average: 176 });
    expect(points[4]).toEqual({ date: "2027-02-12", weight: null, average: 175 });
  });
  test("a long gap leaves the average empty instead of guessing", () => {
    const points = weightSeries([{ date: "2027-02-01", weight: 176 }], "2027-02-12", 50);
    expect(points.at(-1)!.average).toBeNull();
    expect(weightSeries([], "2027-02-12", 50)).toEqual([]);
  });
  test("change in words", () => {
    expect([weightChangeWords(-0.66), weightChangeWords(1.2), weightChangeWords(-0.04)]).toEqual(["0.7 lb down", "1.2 lb up", "no change"]);
  });
});
