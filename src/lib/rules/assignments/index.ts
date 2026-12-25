// The Assignments builder fills these in. Pure calculations only, no database calls.
import type { DayLoad, Misfit, PlanInput, SpreadResult, TodaySummary } from "./types";
export type * from "./types";

/** The spreading rule from section 9. */
export function spreadSteps(_input: PlanInput): SpreadResult {
  return { changes: [], misfits: [] };
}
/** Work that does not fit in the plan as it is saved now. */
export function findMisfits(_input: PlanInput): Misfit[] {
  return [];
}
export function summarizeToday(input: PlanInput): TodaySummary {
  void input;
  return { steps: [], minutesLeft: 0, minutesDone: 0, minutesPlanned: 0, next: null, pastStopTime: false };
}
/** Planned minutes for each of the next 7 days, today first. */
export function minutesPerDay(_input: PlanInput): DayLoad[] {
  return [];
}
