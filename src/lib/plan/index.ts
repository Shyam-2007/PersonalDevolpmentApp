import "server-only";
import { cache } from "react";
import { getNow } from "@/lib/dates/now";
import { check, must } from "@/lib/db/result";
import { requireUser, type Db } from "@/lib/db/server";
import { spreadSteps, type PlanInput } from "@/lib/rules/assignments";

/** Assignments, steps and settings, in the shape the rules in src/lib/rules/assignments take. */
async function readPlan(db: Db): Promise<PlanInput & { lastSpreadOn: string | null; settingsRow: string }> {
  const now = await getNow();
  // Old finished work is not needed to plan, and the database returns at most 1,000 rows.
  const [settings, assignments, steps] = await Promise.all([
    db.from("study_settings").select("*").single().then(must),
    db.from("assignments").select("*").order("due_date", { ascending: false }).order("id").limit(1000).then(must),
    db.from("assignment_steps").select("*").order("created_at", { ascending: false }).order("id").limit(1000).then(must),
  ]);
  assignments.reverse();
  steps.sort((a, b) => a.position - b.position);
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

/** The plan for a page. On the first visit of a new day it spreads the steps again first. */
export const loadPlan = cache(async (): Promise<PlanInput> => {
  const { db } = await requireUser();
  const plan = await readPlan(db);
  return plan.lastSpreadOn === plan.today ? plan : respread(db);
});
