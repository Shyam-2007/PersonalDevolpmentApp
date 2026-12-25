import "server-only";
import { cache } from "react";
import { getNow } from "@/lib/dates/now";
import { check, must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { loadPlan, respread } from "@/lib/plan";
import { isPastStopTime, type PlanInput } from "@/lib/rules/assignments";

/** The plan for the Assignments screens, with its dates up to date. */
export const loadClasswork = cache(async (): Promise<PlanInput> => {
  const { db } = await requireUser();
  const { today } = await getNow();
  // Once the day of a hand-moved step has passed, the app picks its day again.
  await db.from("assignment_steps").update({ moved_by_hand: false }).is("done_at", null).eq("moved_by_hand", true).lt("planned_date", today).then(check);
  const plan = await loadPlan();
  // The plan was spread earlier today, so past the stop time the steps left over still have to move on.
  const leftOver = isPastStopTime(plan) && plan.steps.some((s) => !s.done_at && !s.moved_by_hand && s.planned_date === plan.today
    && plan.assignments.some((a) => a.id === s.assignment_id && !a.done_at));
  return leftOver ? respread(db) : plan;
});

export const loadCanvasTimes = cache(async () => {
  const { db } = await requireUser();
  return db.from("study_settings").select("last_synced_at, last_sync_failed_at").single().then(must);
});
