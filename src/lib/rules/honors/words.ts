import { addDays, daysBetween, monthDayShort, weekdayName, type DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import { aims, leadRoles, roleTitles, terms, usualLead, type LeadRole, type Role } from "./settings";
import type { HonorsInput } from "./types";

export type Person = Row<"club_people">;
export type Task = Row<"club_tasks">;
export type Goal = Row<"club_goals">;
export type Meeting = Row<"club_meetings">;
export type ClubEvent = Row<"club_events">;

const numbers = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
/** "Two", or "12" above ten. */
export const numberWord = (n: number) => numbers[n] ?? n.toLocaleString("en-US");
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export function money(amount: number): string {
  const cents = Math.round(amount * 100) % 100 !== 0;
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** "Today" or "Feb 16", for the end of a task row. */
export const shortDay = (date: DateString | null, today: DateString) =>
  date === null ? "No date" : date === today ? "Today" : monthDayShort(date);
/** "today", "tomorrow", "on Sunday" within the week, otherwise "on Mar 5". */
export function onDay(date: DateString, today: DateString): string {
  const days = daysBetween(today, date);
  return days === 0 ? "today" : days === 1 ? "tomorrow" : `on ${days > 1 && days < 7 ? weekdayName(date) : monthDayShort(date)}`;
}
/** "In 21 days", "Today", "Yesterday", "14 days ago" */
export function daysAway(date: DateString, today: DateString): string {
  const days = daysBetween(today, date);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}
/** "Monday, Feb 15" */
export const dayAndDate = (date: DateString) => `${weekdayName(date)}, ${monthDayShort(date)}`;
export const pastDue = (due: DateString, today: DateString) => {
  const days = daysBetween(due, today);
  return `${numberWord(days)} ${days === 1 ? "day" : "days"} past its date.`;
};
/** "Feb 8 to 14", "Feb 22 to 28", "Jan 25 to 31", "Feb 28 to Mar 6" */
export function weekWords(monday: DateString): string {
  const sunday = addDays(monday, 6);
  return `${monthDayShort(monday)} to ${sunday.slice(0, 7) === monday.slice(0, 7) ? Number(sunday.slice(8)) : monthDayShort(sunday)}`;
}
export const termOf = (today: DateString) => terms.filter((t) => t.from <= today.slice(5)).at(-1)!.name;

// People ---------------------------------------------------------------------
/** "Secretary", "PR manager", "secondary secretary": a role inside a sentence. */
export const roleInSentence = (role: Role) => (role.startsWith("secondary") ? roleTitles[role].toLowerCase() : roleTitles[role]);
/** The name, or "the Secretary" when there is no name yet. */
export const personWords = (person: Pick<Person, "name" | "role">) => person.name.trim() || `the ${roleInSentence(person.role)}`;
export const isLead = (person: Pick<Person, "role">) => (leadRoles as readonly Role[]).includes(person.role);

/** The active person a task belongs to, or null. A task left with someone inactive counts as not assigned. */
export function ownerOf(task: Task, people: Person[]): Person | null {
  if (task.owner_kind !== "person") return null;
  return people.find((p) => p.id === task.person_id && p.active) ?? null;
}
/** "You", a name or role, or "Not assigned". */
export function ownerLabel(task: Task, people: Person[]): string {
  if (task.owner_kind === "me") return "You";
  const person = ownerOf(task, people);
  return person ? person.name.trim() || roleTitles[person.role] : "Not assigned";
}
/** The lead whose group someone is in. */
export function leadRoleOf(person: Person, people: Person[]): LeadRole {
  if (isLead(person)) return person.role as LeadRole;
  const lead = people.find((p) => p.id === person.lead_id);
  return lead && isLead(lead) ? (lead.role as LeadRole) : usualLead[person.role];
}
/** First active person with this role. */
export const holderOf = (role: Role, people: Person[]) => people.find((p) => p.active && p.role === role) ?? null;

/** Who to ask about someone's task: themselves for a lead, the lead for an assistant, never the assistant. */
export function whoToAsk(person: Person, people: Person[]): string {
  if (isLead(person)) return personWords(person);
  const lead = people.find((p) => p.id === person.lead_id && p.active && isLead(p)) ?? holderOf(leadRoleOf(person, people), people)
    // The Vice President covers when that lead is away.
    ?? holderOf("vice_president", people);
  return lead ? personWords(lead) : `the ${roleInSentence(leadRoleOf(person, people))}`;
}

// Goals ----------------------------------------------------------------------
export const activeGoals = (goals: Goal[]) => goals.filter((g) => !g.done_at);
export const aimOf = (goal: Pick<Goal, "title">) => aims.find((a) => a.match.test(goal.title)) ?? null;
const amount = (n: number) => n.toLocaleString("en-US");

/** "42 of 120 people", "Not done yet", "Choose the first problem" */
export function goalWords(goal: Goal): string {
  if (goal.done_at) return "Finished";
  if (!goal.measured) return aimOf(goal)?.toDecide ?? "Choose how to measure it";
  if (goal.target_number === null) return "Not done yet";
  return `${amount(goal.current_number)} of ${amount(goal.target_number)} ${goal.unit}`.trim();
}
/** 0 to 1, or null when there is no number to draw. */
export const goalValue = (goal: Goal) =>
  goal.measured && goal.target_number ? Math.min(1, goal.current_number / goal.target_number) : null;

// Tasks ----------------------------------------------------------------------
export const isOverdue = (task: Task, today: DateString) => !task.done_at && task.due_date !== null && task.due_date < today;
/** The event or goal a task belongs to. */
export function partOf(task: Task, { events, goals }: Pick<HonorsInput, "events" | "goals">): string | null {
  return events.find((e) => e.id === task.event_id)?.title ?? goals.find((g) => g.id === task.goal_id)?.title ?? null;
}
