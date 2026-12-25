import { daysBetween, weekdayName } from "@/lib/dates";
import type { GoalSummary, NextAction, Progress } from "../types";
import { splitEvents } from "./checklist";
import { splitMeetings } from "./meetings";
import { isReviewDue, nextReviewDate } from "./review";
import { honorsSettings } from "./settings";
import type { HonorsInput } from "./types";
import { activeGoals, dayAndDate, goalValue, goalWords, isOverdue, onDay, ownerOf, partOf, pastDue, whoToAsk, type Goal, type Task } from "./words";

export type HonorsNextKey =
  | "no-goals" | "own-overdue-task" | "check-in" | "assign-overdue-task" | "meeting-agenda" | "weekly-review" | "own-next-task" | "goal-measure" | "nothing";
/** The next action, with the task or goal its buttons work on. */
export type HonorsNext = { next: NextAction & { key: HonorsNextKey }; task?: Task; goal?: Goal };

const byDue = (a: Task, b: Task) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.position - b.position;

/** The ordered list in section 10a of the plan. The first match wins. */
export function findNext(input: HonorsInput): HonorsNext {
  const { today, goals, people, events, meetings, tasks, reviews } = input;
  const say = (key: HonorsNextKey, title: string, detail: string, buttonLabel: string | null, href = "/honors", minutes: number | null = null) =>
    ({ key, title, detail, buttonLabel, href, minutes, done: false });

  if (!goals.length) return { next: say("no-goals", "Pick 3 things to achieve this term", "Start from your three aims, or write your own.", "Pick goals") };

  const open = tasks.filter((t) => !t.done_at).sort(byDue);
  const mine = open.filter((t) => t.owner_kind === "me");
  const where = (task: Task) => partOf(task, input);

  // 1. Shyam's own overdue task, oldest first.
  const late = mine.find((t) => isOverdue(t, today));
  if (late) {
    const part = where(late);
    return { task: late, next: say("own-overdue-task", late.title, `${pastDue(late.due_date!, today)}${part ? ` Part of ${part}.` : ""}`, "Mark done") };
  }
  // 2. Someone else's overdue task. One that nobody owns needs an owner first.
  const theirs = open.find((t) => t.owner_kind !== "me" && isOverdue(t, today));
  if (theirs) {
    const owner = ownerOf(theirs, people);
    return {
      task: theirs,
      next: owner
        ? say("check-in", `Check in with ${whoToAsk(owner, people)} about “${theirs.title}”`, pastDue(theirs.due_date!, today), "Mark done")
        : say("assign-overdue-task", `Find someone for “${theirs.title}”`, pastDue(theirs.due_date!, today), "Assign"),
    };
  }
  // 3. A meeting in the next 3 days with no agenda.
  const meeting = splitMeetings(meetings, today);
  const bare = [meeting.next, ...meeting.later].find((m) => m && !m.agenda.trim() && daysBetween(today, m.date) <= honorsSettings.agendaDaysAhead);
  if (bare) {
    const days = daysBetween(today, bare.date);
    const minutes = honorsSettings.agendaMinutes;
    return {
      next: say("meeting-agenda", `Write ${days === 0 ? "today" : days === 1 ? "tomorrow" : weekdayName(bare.date)}’s meeting agenda`,
        `Meeting on ${dayAndDate(bare.date)}. About ${minutes} min.`, "Write it", "/honors/meetings", minutes),
    };
  }
  // 4. The weekly review.
  if (isReviewDue(reviews, today)) {
    const minutes = honorsSettings.reviewMinutes;
    return { next: say("weekly-review", "Do the weekly review", `Three short questions, about ${minutes} min.`, "Start", "/honors/review", minutes) };
  }
  // 5. Shyam's next task by due date.
  const task = mine[0];
  if (task) {
    const part = where(task);
    const due = task.due_date === null ? "No date set." : task.due_date === today ? "Due today." : `Due ${dayAndDate(task.due_date)}.`;
    return { task, next: say("own-next-task", task.title, `${due}${part ? ` Part of ${part}.` : ""}`, "Mark done") };
  }
  // 6. A term goal with no measure yet, unless it is snoozed.
  const goal = activeGoals(goals).find((g) => !g.measured && !(g.snoozed_until && g.snoozed_until > today));
  if (goal) return { goal, next: say("goal-measure", `Decide how to measure “${goal.title}”`, "A number to reach, or done or not done.", "Choose") };

  const event = splitEvents(events, today).nearest;
  const [soonest] = [
    ...(meeting.next ? [{ date: meeting.next.date, words: "meeting" }] : []),
    ...(event ? [{ date: event.date, words: event.title }] : []),
    { date: nextReviewDate(reviews, today), words: "weekly review" },
  ].sort((a, b) => a.date.localeCompare(b.date));
  return { next: { ...say("nothing", "Nothing needs you now", `Next: ${soonest.words} ${onDay(soonest.date, today)}.`, null), done: true } };
}

/** The first active term goal. */
function progressOf(goals: Goal[]): Progress | null {
  if (!goals.length) return null;
  const goal = activeGoals(goals)[0];
  if (!goal) return { value: 1, text: goals.length === 1 ? "Term goal finished" : `All ${goals.length} term goals finished` };
  const value = goalValue(goal);
  if (value === null) return { value: 0, text: `${goal.title}: ${goal.measured ? "not done yet" : "no measure yet"}` };
  const reached = /^reach\b/i.test(goal.title) && goal.unit && !/reached/i.test(goal.unit);
  return { value, text: `${goalWords(goal)}${reached ? " reached" : ""}` };
}

export const summarizeHonors = (input: HonorsInput): GoalSummary => ({ next: findNext(input).next, progress: progressOf(input.goals) });
