import { clock, daysBetween, duration, monthDayShort, timeToMinutes, weekdayName, weekdayShort, type DateString } from "@/lib/dates";
import type { Misfit, PlanInput } from "./types";

/** "today", "tomorrow", "Friday", or "Feb 22" when a weekday would be unclear. */
export function dayWord(date: DateString, today: DateString, short = false): string {
  const days = daysBetween(today, date);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return Math.abs(days) < 7 ? (short ? weekdayShort : weekdayName)(date) : monthDayShort(date);
}
/** "due Sun" or "was due Wed" */
export const dueWords = (due: DateString, today: DateString) =>
  `${due < today ? "was due" : "due"} ${daysBetween(today, due) === 1 ? weekdayShort(due) : dayWord(due, today, true)}`;

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Lower case for the middle of a sentence, but leaves "SQL practice" alone. */
export const midSentence = (text: string) => (/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);
const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
/** "Two steps" */
export const countSteps = (n: number) => `${words[n] ?? n} ${n === 1 ? "step" : "steps"}`;
/** "55 min" below an hour, then "1h 30m". */
export const longMinutes = (minutes: number) => (minutes < 60 ? `${minutes} min` : duration(minutes));

/** Why an assignment does not fit, and which of its steps are affected. */
export function explainMisfit({ today, nowMinutes, settings, steps }: PlanInput, { assignmentId, title, dueDate }: Misfit) {
  const cap = settings.daily_cap_minutes;
  const open = steps.filter((s) => s.assignment_id === assignmentId && !s.done_at).sort((a, b) => a.position - b.position);
  const onDay = (s: (typeof open)[number]) => s.moved_by_hand && s.planned_date !== null && s.planned_date >= today;
  const noDay = open.filter((s) => !onDay(s) && !s.planned_date);
  const tooLate = open.filter((s) => onDay(s) && dueDate >= today && s.planned_date! > dueDate);
  const tooLong = noDay.find((s) => s.minutes > cap);
  const due = dueDate < today ? `was due ${dayWord(dueDate, today)}` : `is due ${dayWord(dueDate, today)}`;
  const stop = timeToMinutes(settings.stop_time);
  let reason: string;
  if (tooLong) reason = `${title} ${due}. “${tooLong.title}” takes longer than your daily limit of ${cap} minutes.`;
  else if (!noDay.length && tooLate.length) reason = `${title} ${due}, but you moved part of it to a later day.`;
  else if (dueDate === today) reason = `${title} ${due} and ${nowMinutes >= stop ? `it is past ${clock(stop)}` : "today is full"}.`;
  else reason = `${title} ${due} and every day before it is full.`;
  return { reason, steps: [...noDay, ...tooLate].map((s) => ({ id: s.id, title: s.title, minutes: s.minutes })) };
}
