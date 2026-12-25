"use server";

import { revalidatePath } from "next/cache";
import { check, runAction, UserError } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { loadGoalSummaries, loadWeek } from ".";

export async function getGoalSummaries() {
  return runAction(loadGoalSummaries);
}

export async function saveWeek(input: {
  mode: "normal" | "heavy"; clubMinutes: number; aiMinutes: number; philosophyMinutes: number; pagesPerDay: number;
  heavyDailyMinutes: number; budgetMinutes: number;
}) {
  return runAction(async () => {
    const minutes = [input.clubMinutes, input.aiMinutes, input.philosophyMinutes, input.heavyDailyMinutes, input.budgetMinutes];
    if (minutes.some((m) => !Number.isInteger(m) || m < 0 || m > 10080)) throw new UserError("Minutes need to be a whole number, 0 or more.");
    if (!Number.isInteger(input.pagesPerDay) || input.pagesPerDay < 1) throw new UserError("Pages a day needs to be 1 or more.");
    if (input.mode !== "normal" && input.mode !== "heavy") throw new UserError("Pick normal or heavy.");
    const { db, userId } = await requireUser();
    const { week, settings, monday } = await loadWeek();
    await db.from("goal_settings").update({
      club_minutes: input.clubMinutes, ai_minutes: input.aiMinutes,
      philosophy_minutes: input.philosophyMinutes, pages_per_day: input.pagesPerDay,
      heavy_daily_minutes: input.heavyDailyMinutes, weekly_budget_minutes: input.budgetMinutes,
    }).eq("id", settings.id).then(check);
    // Only a real switch counts as set by hand, so editing the minutes leaves the automatic check on.
    if (input.mode !== week.mode) {
      await db.from("week_modes")
        .upsert({ user_id: userId, week_start: monday, mode: input.mode, set_by_hand: true }, { onConflict: "user_id,week_start" })
        .then(check);
    }
    revalidatePath("/", "layout");
    return null;
  });
}
