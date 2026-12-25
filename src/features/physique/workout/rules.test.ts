import { describe, expect, test } from "vitest";
import {
  formatSet, lastDone, liftScore, nextTemplate, parseNumber, personalRecords, previousResult, progressionHint, searchExercises, weeklySets,
  type Exercise, type SetRow, type Workout,
} from "./rules";

let count = 0;
const set = (exerciseId: string, weight: number | null, reps: number | null, more: Partial<SetRow> = {}): SetRow => ({
  id: `s${++count}`, exerciseId, position: 1, number: ++count, weight, reps, done: true, repsMin: 8, repsMax: 12, rest: 120, ...more });
const workout = (date: string, sets: SetRow[], more: Partial<Workout> = {}): Workout => ({
  id: `w${++count}`, name: "W", date, templateId: null, startedAt: `${date}T18:00:00Z`, finishedAt: `${date}T19:00:00Z`, notes: "", sets, ...more });
const exercise = (id: string, primary: string[], secondary: string[] = [], equipment = "barbell"): Exercise => ({ id, name: id, primary, secondary, equipment });
const list = { bench: exercise("bench", ["chest"], ["triceps", "shoulders"]), odd: exercise("odd", ["chest"], ["chest", "biceps"]) };

describe("weekly sets", () => {
  // February 12, 2027 is a Friday, so the week is February 8 to 14.
  test("runs Monday to Sunday and counts 1 and 0.5", () => {
    const all = [
      workout("2027-02-07", [set("bench", 100, 8)]), workout("2027-02-08", [set("bench", 100, 8), set("bench", 100, 8)]),
      workout("2027-02-14", [set("bench", 100, 8)]), workout("2027-02-15", [set("bench", 100, 8)])];
    expect(weeklySets(all, list, "2027-02-12")).toEqual({ chest: 3, triceps: 1.5, shoulders: 1.5 });
    expect(weeklySets(all, list, "2027-02-14")).toEqual(weeklySets(all, list, "2027-02-08"));
  });
  test("skips sets without a tick and never counts a muscle twice", () => {
    expect(weeklySets([workout("2027-02-12", [set("odd", 1, 1), set("odd", 1, 1, { done: false })])], list, "2027-02-12")).toEqual({ chest: 1, biceps: 0.5 });
  });
});

describe("previous result", () => {
  test("comes from the newest finished workout with a ticked set of the exercise", () => {
    const newest = workout("2027-02-10", [set("bench", 135, 8), set("bench", 135, null, { done: false }), set("bench", 130, 7)]);
    const all = [
      workout("2027-02-01", [set("bench", 100, 5)]), newest, workout("2027-02-11", [set("bench", 200, 5, { done: false })]),
      workout("2027-02-12", [set("bench", 300, 1)], { finishedAt: null }), workout("2027-02-12", [set("odd", 1, 1)])];
    expect(previousResult(all, "bench")).toMatchObject({ date: "2027-02-10", sets: [{ weight: 135, reps: 8 }, { weight: 130, reps: 7 }] });
    expect(previousResult(all, "bench", newest.id)?.date).toBe("2027-02-01");
    expect(previousResult(all, "squat")).toBeNull();
  });
  test("two on one day: the later one wins", () => {
    const day = "2027-02-10";
    const all = [workout(day, [set("bench", 2, 2)], { startedAt: `${day}T20:00:00Z` }), workout(day, [set("bench", 1, 1)], { startedAt: `${day}T08:00:00Z` })];
    expect(previousResult(all, "bench")?.sets).toEqual([{ weight: 2, reps: 2 }]);
  });
});

describe("progression hint", () => {
  test("appears when every set reached the top of its range", () => {
    expect(progressionHint([set("a", 135, 12), set("a", 135, 13)])).toContain("137.5 to 140 lbs");
    expect(progressionHint([set("a", 135, 12), set("a", 130, 12)])).toContain("2.5 to 5 lbs more");
    expect(progressionHint([set("a", null, 12)])).toContain("2.5 to 5 lbs more");
  });
  test("stays away when one set fell short, was not done, or has no range", () => {
    expect(progressionHint([set("a", 135, 12), set("a", 135, 11)])).toBeNull();
    expect(progressionHint([set("a", 135, 12), set("a", 135, 12, { done: false })])).toBeNull();
    expect(progressionHint([set("a", 135, 12, { repsMax: null })])).toBeNull();
    expect(progressionHint([])).toBeNull();
  });
});

describe("personal records", () => {
  test("compares weight × (1 + reps ÷ 30)", () => {
    expect(liftScore(150, 10)).toBe(200);
    const records = personalRecords([workout("2027-02-03", [set("bench", 190, 1)]), workout("2027-02-01", [set("bench", 150, 10)]),
      workout("2027-02-04", [set("bench", 500, 5, { done: false })]), workout("2027-02-05", [set("bench", 500, 5)], { finishedAt: null })]);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ date: "2027-02-01", weight: 150, reps: 10 });
    expect(records[0].score).toBeCloseTo(200);
  });
  test("with no weight the most reps wins, any weight beats that, and a tie keeps the first", () => {
    const first = workout("2027-02-01", [set("pullup", null, 12), set("pullup", null, 9)]);
    expect(personalRecords([first, workout("2027-02-02", [set("pullup", null, 12)])])[0]).toMatchObject({ date: "2027-02-01", weight: null, reps: 12 });
    expect(personalRecords([first, workout("2027-02-03", [set("pullup", 10, 3)])])[0]).toMatchObject({ weight: 10, reps: 3 });
  });
});

describe("next workout", () => {
  const templates = [
    { id: "legs", position: 3, suggested: false }, { id: "arms", position: 1, suggested: false },
    { id: "chest", position: 2, suggested: false }, { id: "upper", position: 0, suggested: true }];
  const did = (templateId: string, date: string, more: Partial<Workout> = {}) => workout(date, [], { templateId, ...more });
  test("never done comes first, in order, and suggested ones never do", () => {
    expect(nextTemplate(templates, lastDone([]))?.id).toBe("arms");
    expect(nextTemplate(templates, lastDone([did("arms", "2027-02-01")]))?.id).toBe("chest");
  });
  test("then the one done longest ago", () => {
    const all = [did("legs", "2027-02-01"), did("arms", "2027-02-02"), did("chest", "2027-02-03")];
    expect(nextTemplate(templates, lastDone(all))?.id).toBe("legs");
    expect(nextTemplate(templates, lastDone([...all, did("legs", "2027-02-04")]))?.id).toBe("arms");
    expect(nextTemplate(templates, lastDone([...all, did("legs", "2027-02-04", { finishedAt: null })]))?.id).toBe("legs");
  });
  test("no own templates", () => expect(nextTemplate([templates[3]], lastDone([]))).toBeNull());
});

test("numbers typed by hand", () => {
  const weight = { decimals: true, max: 9999 };
  expect(["", "12.", "12,5", ".5", "0", "10000", "1e3", "-5", "abc"].map((t) => parseNumber(t, weight))).toEqual([null, 12, 12.5, 0.5, 0, undefined, undefined, undefined, undefined]);
  expect(parseNumber("8.5", { decimals: false, max: 999 })).toBeUndefined();
  expect(formatSet({ weight: 1102.5, reps: 8 })).toBe("1,102.5 × 8");
  expect(formatSet({ weight: null, reps: 1 })).toBe("1 rep");
});

test("exercise search", () => {
  const all = [
    { ...exercise("1", ["chest"], ["triceps"]), name: "Barbell Bench Press - Medium Grip" },
    { ...exercise("2", ["triceps"], [], "body only"), name: "Bench Dips" }, { ...exercise("3", ["lats"], [], "body only"), name: "Pull-Up" }];
  const find = (text: string, muscle = "", equipment = "") => searchExercises(all, { text, muscle, equipment }).map((e) => e.id);
  expect(find("press bench")).toEqual(["1"]);
  expect(find("bench")).toEqual(["2", "1"]);
  expect(find("pullup")).toEqual(["3"]);
  expect(find("", "triceps")).toEqual(["2", "1"]);
  expect(find("bench", "triceps", "barbell")).toEqual(["1"]);
  expect(find("zzz")).toEqual([]);
});
