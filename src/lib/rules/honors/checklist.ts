import { addDays, daysBetween, type DateString } from "@/lib/dates";
import type { NewRow } from "@/lib/db/rows";
import { eventChecklist } from "./settings";
import { holderOf, type ClubEvent, type Person, type Task } from "./words";

/**
 * Dates that have already passed are spread evenly from today up to the next date that has not.
 * `dates` run from early to late. Dates from today on stay as they are.
 */
export function spreadPassed(dates: DateString[], today: DateString): DateString[] {
  const passed = dates.filter((d) => d < today).length;
  const next = dates[passed] ?? today;
  const room = daysBetween(today, next);
  return dates.map((d, i) => (i < passed ? addDays(today, Math.floor((i * room) / passed)) : d));
}

export type ChecklistTask = Pick<Required<NewRow<"club_tasks">>, "title" | "due_date" | "owner_kind" | "person_id" | "position">;

export const checklistDates = (eventDate: DateString, today: DateString) =>
  spreadPassed(eventChecklist.map((t) => addDays(eventDate, -t.before)), today);

/** The starter tasks for an event, with dates and suggested owners. */
export function makeChecklist(eventDate: DateString, today: DateString, people: Person[]): ChecklistTask[] {
  const dates = checklistDates(eventDate, today);
  return eventChecklist.map(({ title, owner }, position) => {
    const person = owner === "me" ? null : holderOf(owner, people);
    return {
      title, position, due_date: dates[position], person_id: person?.id ?? null,
      owner_kind: owner === "me" ? "me" : person ? "person" : "unassigned",
    };
  });
}

/** New dates for an event's open tasks when the event moves. Finished and undated tasks stay put. */
export function moveChecklist(tasks: Task[], from: DateString, to: DateString, today: DateString): { id: string; due_date: DateString }[] {
  const days = daysBetween(from, to);
  const open = tasks.filter((t) => !t.done_at && t.due_date !== null).sort((a, b) => a.due_date!.localeCompare(b.due_date!) || a.position - b.position);
  const dates = spreadPassed(open.map((t) => addDays(t.due_date!, days)), today);
  return days === 0 ? [] : open.map((t, i) => ({ id: t.id, due_date: dates[i] }));
}

/** The nearest event first, then later ones, then past ones with the newest first. */
export function splitEvents(events: ClubEvent[], today: DateString) {
  const byDate = [...events].sort((a, b) => a.date.localeCompare(b.date));
  const [nearest = null, ...later] = byDate.filter((e) => e.date >= today);
  return { nearest, later, past: byDate.filter((e) => e.date < today).reverse() };
}
