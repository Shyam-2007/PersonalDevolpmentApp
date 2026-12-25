import { expect, it, vi } from "vitest";
import type { CheckIn, Stats } from "./data";
import { standing } from "./data";
import { fitWithin } from "@/lib/physique/shrink";
import { periodWords, summaryText } from "./summary";

vi.mock("server-only", () => ({}));

const checkIn = (values: Partial<CheckIn> = {}): CheckIn => ({
  id: "a", user_id: "u", created_at: "", updated_at: "", period_start: "2027-01-30", period_end: "2027-02-12", waist_in: 33, energy: 4, hunger: 2,
  sleep: null, pain: false, notes: "Slept badly.", suggestion: null, reason: "", decision: null, decided_at: null, ...values,
});
const answered = { suggestion: { calories: 2650 } };

it("a check-in is due every 14 days", () => {
  const done = checkIn({ ...answered, decision: "accepted" });
  expect(standing([], "2027-02-12")).toMatchObject({ mode: "answer", due: null });
  expect(standing([done], "2027-02-25")).toMatchObject({ mode: "wait", due: "2027-02-26" });
  expect(standing([done], "2027-02-26")).toMatchObject({ mode: "answer", open: null });
});
it("stays open until it is decided or the next one is due", () => {
  const undecided = checkIn(answered);
  expect(standing([undecided], "2027-02-25")).toMatchObject({ mode: "decide", open: undecided });
  expect(standing([undecided], "2027-02-26")).toMatchObject({ mode: "answer", open: null });
  // Only a photo so far: still asking, and it does not move the due date.
  expect(standing([checkIn()], "2027-02-14")).toMatchObject({ mode: "answer", due: null, open: checkIn() });
});
it("photos fit within 1600 pixels and are never enlarged", () => {
  expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
  expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
});
it("names the period", () => {
  expect(periodWords(checkIn())).toBe("Jan 30 to Feb 12");
  expect(periodWords({ period_start: "2026-12-12", period_end: "2026-12-25" })).toBe("Dec 12 to 25");
});
it("writes a plain summary", () => {
  const stats: Stats = {
    food: { daysLogged: 13, kcal: 2640.4, protein: 178 }, weight: 177.12, weightChange: { average: 177.12, previous: 177.5, lbs: -0.38, percent: -0.214 },
    workouts: 8, lifts: [{ exerciseId: "x", name: "Barbell Squat", best: { weight: 205, reps: 6 }, previous: { weight: 200, reps: 6 }, changePercent: 2.5 }],
    stuck: [], weeklySets: [{ muscle: "chest", sets: 8.5 }], hasLogs: true,
  };
  const text = summaryText({ checkIn: checkIn(), stats, previousWaist: 33, suggestion: null, target: null });
  expect(text).toContain("2,640 kcal and 178 g protein");
  expect(text).toContain("177.1 lbs (-0.4 lbs, -0.21% in a week)");
  expect(text).toContain("Barbell Squat: best 205 lbs × 6, before 200 lbs × 6 (+2.5%)");
  expect(text).toContain("Waist: 33 in (no change)");
  expect(text).toContain("Sleep: not given");
  expect(text).not.toMatch(/http|photo|undefined|null/i);
});
