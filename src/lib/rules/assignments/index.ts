import { addDays, dateRange, timeToMinutes, type DateString } from "@/lib/dates";
import type { DayLoad, Misfit, PlanInput, PlannedStep, SpreadResult, TodaySummary } from "./types";
export type * from "./types";
export * from "./starter-steps";
export * from "./words";

type Assignment = PlanInput["assignments"][number];
type Step = PlanInput["steps"][number];

const later = (a: DateString, b: DateString) => (a > b ? a : b);
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byDue = (a: Assignment, b: Assignment) => byText(a.due_date, b.due_date) || byText(a.title, b.title) || byText(a.id, b.id);
const byPosition = (a: Step, b: Step) => a.position - b.position || byText(a.created_at, b.created_at) || byText(a.id, b.id);

/** From the stop time on, nothing more is planned for today. */
export const isPastStopTime = ({ nowMinutes, settings }: Pick<PlanInput, "nowMinutes" | "settings">) =>
  nowMinutes >= timeToMinutes(settings.stop_time);

/** Every step still in the plan with its assignment, earliest due date first and each assignment's steps in order. */
export function plannedSteps({ assignments, steps }: PlanInput): PlannedStep[] {
  const groups = Map.groupBy(steps, (s) => s.assignment_id);
  return assignments.toSorted(byDue).flatMap((assignment) =>
    (groups.get(assignment.id) ?? []).toSorted(byPosition)
      // Finishing an assignment takes its open steps out of the plan. Steps ticked one by one stay on their day.
      .filter((step) => (step.done_at ? !step.done_with_assignment : !assignment.done_at))
      .map((step) => ({ step, assignment })));
}

/** A step moved by hand stays on its day until that day has passed. */
const staysPut = (step: Step, today: DateString) => step.moved_by_hand && step.planned_date !== null && step.planned_date >= today;

/** The spreading rule from section 9. The result depends only on finished and hand-moved steps, so running it twice changes nothing. */
export function spreadSteps(input: PlanInput): SpreadResult {
  const { today, settings } = input;
  const cap = settings.daily_cap_minutes;
  const firstDay = isPastStopTime(input) ? addDays(today, 1) : today;
  const planned = plannedSteps(input);

  const load = new Map<DateString, number>();
  const add = (date: DateString, minutes: number) => load.set(date, (load.get(date) ?? 0) + minutes);
  for (const { step } of planned) {
    if (step.planned_date && (step.done_at || staysPut(step, today))) add(step.planned_date, step.minutes);
  }

  /** The days to try, best first. `from` is the day of the assignment's step before this one. */
  function* daysToTry(due: DateString, from: DateString): Generator<DateString> {
    if (due < today) {
      // Late work has no last day. A step fills at most one day, so this always reaches a free one.
      for (let i = 0; i <= planned.length; i++) yield addDays(from, i);
      return;
    }
    const target = later(addDays(due, -1), today);
    for (let d = from; d <= target; d = addDays(d, 1)) yield d;
    if (due >= firstDay) yield due;
    // Doing steps out of order is still better than saying the work does not fit.
    for (let d = firstDay; d < from && d <= due; d = addDays(d, 1)) yield d;
  }
  function firstFreeDay(step: Step, due: DateString, from: DateString): DateString | null {
    if (step.minutes > cap) return null;
    for (const day of daysToTry(due, from)) if ((load.get(day) ?? 0) + step.minutes <= cap) return day;
    return null;
  }

  const changes: SpreadResult["changes"] = [];
  const misfits = new Map<string, Misfit>();
  const previousDay = new Map<string, DateString>();
  for (const { step, assignment } of planned) {
    if (step.done_at) continue;
    const from = previousDay.get(assignment.id) ?? firstDay;
    let day: DateString | null;
    let fits: boolean;
    if (staysPut(step, today)) {
      day = step.planned_date!;
      fits = assignment.due_date < today || day <= assignment.due_date;
    } else {
      day = firstFreeDay(step, assignment.due_date, from);
      fits = day !== null;
      if (day) add(day, step.minutes);
      if (day !== step.planned_date) changes.push({ stepId: step.id, plannedDate: day });
    }
    if (day) previousDay.set(assignment.id, later(from, day));
    if (!fits) {
      const minutesOver = (misfits.get(assignment.id)?.minutesOver ?? 0) + step.minutes;
      misfits.set(assignment.id, { assignmentId: assignment.id, title: assignment.title, dueDate: assignment.due_date, minutesOver });
    }
  }
  return { changes, misfits: [...misfits.values()] };
}

/** Work that does not fit in the plan as it is saved now. Asks the spreading rule, so the two can never disagree. */
export function findMisfits(input: PlanInput): Misfit[] {
  return spreadSteps(input).misfits;
}

/** The steps planned for one day, in order. */
export const stepsOn = (input: PlanInput, date: DateString): PlannedStep[] =>
  plannedSteps(input).filter(({ step }) => step.planned_date === date);

const minutesOf = (steps: PlannedStep[]) => steps.reduce((sum, { step }) => sum + step.minutes, 0);

export function summarizeToday(input: PlanInput): TodaySummary {
  const steps = stepsOn(input, input.today);
  const open = steps.filter(({ step }) => !step.done_at);
  const minutesPlanned = minutesOf(steps);
  const minutesLeft = minutesOf(open);
  return { steps, minutesLeft, minutesDone: minutesPlanned - minutesLeft, minutesPlanned, next: open[0] ?? null, pastStopTime: isPastStopTime(input) };
}

/** Planned minutes for each of the next 7 days, today first. */
export function minutesPerDay(input: PlanInput): DayLoad[] {
  const planned = plannedSteps(input);
  return dateRange(input.today, 7).map((date) => ({ date, minutes: minutesOf(planned.filter(({ step }) => step.planned_date === date)) }));
}

/** The first open step after today, or null. */
export function nextAfterToday(input: PlanInput): PlannedStep | null {
  const ahead = plannedSteps(input).filter(({ step }) => !step.done_at && step.planned_date && step.planned_date > input.today);
  return ahead.toSorted((a, b) => byText(a.step.planned_date!, b.step.planned_date!))[0] ?? null;
}

/** After the stop time: how many of today's steps the plan moved to later days. */
export function movedAtStopTime(input: PlanInput): number {
  if (!isPastStopTime(input)) return 0;
  // Ask where the steps would be if there were still time today.
  const earlier = new Map(spreadSteps({ ...input, nowMinutes: -1 }).changes.map((c) => [c.stepId, c.plannedDate]));
  return plannedSteps(input).filter(({ step }) =>
    !step.done_at && step.planned_date && step.planned_date > input.today && earlier.get(step.id) === input.today).length;
}

/** Past-due work to ask about, oldest first. The feed cannot tell whether it was turned in. */
export const turnInQuestions = ({ today, assignments }: PlanInput): Assignment[] =>
  assignments.filter((a) => !a.done_at && a.due_date < today && (!a.ask_again_on || a.ask_again_on <= today)).toSorted(byDue);
