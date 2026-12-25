import { addDays, clock, dateOf, daysBetween, longDate, minutesOf, monthDayShort, weekdayLetter, weekdayName, weekdayShort, type DateString } from "@/lib/dates";
import { dayWord, minutesPerDay, stepsOn, type PlanInput, type PlannedStep } from "@/lib/rules/assignments";
import type { ListItem } from "./assignment-list";
import { listSettings } from "./settings";
import type { StepLine } from "./today-steps";
import type { WeekDay } from "./week-card";

export const stepLine = ({ step }: PlannedStep, detail: string): StepLine =>
  ({ id: step.id, title: step.title, detail, minutes: step.minutes, done: step.done_at !== null });

/** "at 8:10 AM", "yesterday at 9:40 PM" or "on Feb 10 at 9:40 PM" */
export function whenWords(time: string, today: DateString): string {
  const date = dateOf(time);
  const at = `at ${clock(minutesOf(time))}`;
  if (date === today) return at;
  return date === addDays(today, -1) ? `yesterday ${at}` : `on ${monthDayShort(date)} ${at}`;
}

export const weekDays = (plan: PlanInput): WeekDay[] =>
  minutesPerDay(plan).map(({ date, minutes }) => ({
    date, minutes, letter: weekdayLetter(date), name: date === plan.today ? "Today" : weekdayName(date),
    steps: stepsOn(plan, date).map((p) => stepLine(p, p.assignment.title)),
  }));

/** Open assignments by due date, then finished ones with the newest first. `asked` is already on the page in its own block. */
export function listItems({ today, assignments, steps }: PlanInput, asked?: string): ListItem[] {
  const groups = Map.groupBy(steps, (s) => s.assignment_id);
  const compare = (a: PlanInput["assignments"][number], b: typeof a) =>
    a.due_date.localeCompare(b.due_date) || a.title.localeCompare(b.title, "en", { numeric: true }) || a.id.localeCompare(b.id);
  const sorted = assignments.filter((a) => a.id !== asked).toSorted(compare);
  return [...sorted.filter((a) => !a.done_at), ...sorted.filter((a) => a.done_at).reverse()].map((a) => {
    const away = daysBetween(today, a.due_date);
    const own = groups.get(a.id) ?? [];
    const late = !a.done_at && away < 0 ? `was due ${dayWord(a.due_date, today, true)}` : "";
    return {
      id: a.id, title: a.title, course: a.course, done: a.done_at !== null, later: away > listSettings.daysShown,
      // The month says more than the weekday once a date is far away.
      top: away > listSettings.daysShown || away < -6 ? monthDayShort(a.due_date).split(" ")[0] : weekdayShort(a.due_date),
      day: String(Number(a.due_date.slice(8))), fullDate: `Due ${longDate(a.due_date)}. `,
      detail: a.course && late ? `${a.course}, ${late}` : a.course || (late && late[0].toUpperCase() + late.slice(1)),
      stepsDone: own.filter((s) => s.done_at).length, steps: own.length,
    };
  });
}

/** Courses for the filter, the ones with the most open work first. Courses from earlier terms drop out. */
export function courseNames({ today, assignments }: PlanInput): string[] {
  const since = addDays(today, -listSettings.courseDays);
  const open = new Map<string, number>();
  for (const a of assignments) {
    if (a.course && (!a.done_at || a.due_date >= since)) open.set(a.course, (open.get(a.course) ?? 0) + (a.done_at || a.due_date < today ? 0 : 1));
  }
  return [...open].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([course]) => course);
}
