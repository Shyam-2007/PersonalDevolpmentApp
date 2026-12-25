import type { Row } from "@/lib/db/rows";

export type WeekPlan = {
  mode: "normal" | "heavy";
  setByHand: boolean;
  classMinutes: number;
  weeklyBudget: number;
  /** Minutes for this week. */
  clubMinutes: number;
  aiMinutes: number;
  philosophyMinutes: number;
  /** Minutes a day that AI and Philosophy each ask for in a heavy week. */
  heavyDailyMinutes: number;
  /** Over the budget even at the heavy amounts: suggest pausing AI and Philosophy. */
  suggestPause: boolean;
  /** The week just turned heavy, so the caller should save it. It then stays heavy until Monday. */
  saveHeavy: boolean;
};

/** The weekly time budget from section 10 of docs/PLAN.md. */
export function planWeek(input: {
  classMinutes: number;
  doesNotFit: boolean;
  settings: Pick<Row<"goal_settings">,
    "weekly_budget_minutes" | "club_minutes" | "ai_minutes" | "philosophy_minutes" | "heavy_daily_minutes">;
  saved: Pick<Row<"week_modes">, "mode" | "set_by_hand"> | null;
}): WeekPlan {
  const { classMinutes, doesNotFit, settings: s, saved } = input;
  const normalTotal = classMinutes + s.club_minutes + s.ai_minutes + s.philosophy_minutes;
  const looksHeavy = normalTotal > s.weekly_budget_minutes || doesNotFit;
  const setByHand = saved?.set_by_hand ?? false;
  const mode = setByHand ? saved!.mode : saved?.mode === "heavy" || looksHeavy ? "heavy" : "normal";
  const heavyWeekly = s.heavy_daily_minutes * 7;
  const heavy = mode === "heavy";
  return {
    mode,
    setByHand,
    classMinutes,
    weeklyBudget: s.weekly_budget_minutes,
    clubMinutes: s.club_minutes,
    aiMinutes: heavy ? heavyWeekly : s.ai_minutes,
    philosophyMinutes: heavy ? heavyWeekly : s.philosophy_minutes,
    heavyDailyMinutes: s.heavy_daily_minutes,
    suggestPause: classMinutes + s.club_minutes + heavyWeekly * 2 > s.weekly_budget_minutes,
    saveHeavy: mode === "heavy" && saved?.mode !== "heavy",
  };
}
