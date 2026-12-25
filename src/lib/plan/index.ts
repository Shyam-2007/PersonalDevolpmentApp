import "server-only";
import { cache } from "react";
import { getNow } from "@/lib/dates/now";
import { check, must } from "@/lib/db/result";
import { requireUser, type Db } from "@/lib/db/server";
import { isPastStopTime, spreadSteps, type PlanInput } from "@/lib/rules/assignments";

const PAGE = 1000;
/** The database returns at most 1,000 rows at a time, so this asks until there are no more. */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const next = must(await page(rows.length, rows.length + PAGE - 1));
    rows.push(...next);
    if (next.length < PAGE) return rows;
  }
}

/** Assignments, steps and settings, in the shape the rules in src/lib/rules/assignments take. */
async function readPlan(db: Db): Promise<PlanInput & { lastSpreadOn: string | null; settingsRow: string }> {
  const now = await getNow();
  const [settings, assignments, steps] = await Promise.all([
    db.from("study_settings").select("*").single().then(must),
    readAll((from, to) => db.from("assignments").select("*").order("due_date").order("id").range(from, to)),
    readAll((from, to) => db.from("assignment_steps").select("*").order("position").order("id").range(from, to)),
  ]);
  return { today: now.today, nowMinutes: now.minutes, settings, assignments, steps, lastSpreadOn: settings.last_spread_on, settingsRow: settings.id };
}

/** Spread the steps again and save the new dates. Call after a sync, an edit or a tick. */
export async function respread(db: Db): Promise<PlanInput> {
  const plan = await readPlan(db);
  const { changes } = spreadSteps(plan);
  await Promise.all(changes.map((c) =>
    db.from("assignment_steps").update({ planned_date: c.plannedDate }).eq("id", c.stepId).then(check)));
  await db.from("study_settings").update({ last_spread_on: plan.today }).eq("id", plan.settingsRow).then(check);
  const dates = new Map(changes.map((c) => [c.stepId, c.plannedDate]));
  return { ...plan, steps: plan.steps.map((s) => (dates.has(s.id) ? { ...s, planned_date: dates.get(s.id)! } : s)) };
}

/**
 * The plan for a page, with its dates up to date. It spreads the steps again on the first visit of a new day,
 * and past the stop time when steps are still left on today.
 */
export const loadPlan = cache(async (): Promise<PlanInput> => {
  const { db } = await requireUser();
  const { today } = await getNow();
  // Once the day of a hand-moved step has passed, the app picks its day again.
  await db.from("assignment_steps").update({ moved_by_hand: false }).is("done_at", null).eq("moved_by_hand", true).lt("planned_date", today).then(check);
  const plan = await readPlan(db);
  const open = new Set(plan.assignments.filter((a) => !a.done_at).map((a) => a.id));
  const leftOver = isPastStopTime(plan) && plan.steps.some((s) =>
    !s.done_at && !s.moved_by_hand && s.planned_date === today && open.has(s.assignment_id));
  return plan.lastSpreadOn === today && !leftOver ? plan : respread(db);
});
