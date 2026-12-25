import { expect, test } from "vitest";
import { planWeek } from ".";

const settings = { weekly_budget_minutes: 1050, club_minutes: 90, ai_minutes: 150, philosophy_minutes: 140, heavy_daily_minutes: 10 };
const plan = (classMinutes: number, saved: Parameters<typeof planWeek>[0]["saved"] = null, doesNotFit = false) =>
  planWeek({ classMinutes, doesNotFit, settings, saved });

test("no assignment data is a normal week", () => {
  expect(plan(0)).toMatchObject({ mode: "normal", aiMinutes: 150, philosophyMinutes: 140, saveHeavy: false });
});
test("exactly 670 class minutes is still normal, 671 is heavy", () => {
  expect(plan(670).mode).toBe("normal");
  expect(plan(671)).toMatchObject({ mode: "heavy", clubMinutes: 90, aiMinutes: 70, philosophyMinutes: 70, saveHeavy: true });
});
test("work that does not fit makes the week heavy", () => {
  expect(plan(100, null, true).mode).toBe("heavy");
});
test("a week that turned heavy on Wednesday stays heavy after the class minutes drop", () => {
  expect(plan(300, { mode: "heavy", set_by_hand: false })).toMatchObject({ mode: "heavy", saveHeavy: false });
});
test("the switch by hand wins both ways", () => {
  expect(plan(900, { mode: "normal", set_by_hand: true })).toMatchObject({ mode: "normal", setByHand: true, saveHeavy: false });
  expect(plan(0, { mode: "heavy", set_by_hand: true }).mode).toBe("heavy");
});
test("over budget even at the heavy amounts suggests a pause", () => {
  expect(plan(820).suggestPause).toBe(false);
  expect(plan(821).suggestPause).toBe(true);
});
