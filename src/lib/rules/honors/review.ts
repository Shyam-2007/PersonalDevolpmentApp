import { addDays, dateOf, daysBetween, weekStart, type DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import { honorsSettings } from "./settings";
import { goalWords, type Goal, type Task } from "./words";

export type Review = Row<"club_reviews">;

/**
 * A review saves while it is being written. The database wants a date on every row, so a draft carries the day
 * before its own week, which no finished review can have.
 */
export const draftDate = (week: DateString) => addDays(week, -1);
export const isFinished = (review: Review) => review.reviewed_on >= review.week_start;

const finished = (reviews: Review[]) => reviews.filter(isFinished);
const lastReview = (reviews: Review[]) => finished(reviews).map((r) => r.reviewed_on).sort().at(-1) ?? null;
const reviewed = (reviews: Review[], week: DateString) => finished(reviews).some((r) => r.week_start === week);

/** Sunday without a review of this week, or more than 7 days since the last one. Before the first review, only Sunday. */
export function isReviewDue(reviews: Review[], today: DateString): boolean {
  const week = weekStart(today);
  if (today === addDays(week, 6) && !reviewed(reviews, week)) return true;
  const last = lastReview(reviews);
  return last !== null && daysBetween(last, today) > honorsSettings.reviewEveryDays;
}

/** The first day a review will be due, today included. */
export function nextReviewDate(reviews: Review[], today: DateString): DateString {
  for (let day = today; ; day = addDays(day, 1)) if (isReviewDue(reviews, day)) return day;
}

/** The Monday of the week to review. Early in a week, a missed review of the week before comes first. */
export function weekToReview(reviews: Review[], today: DateString): DateString {
  const week = weekStart(today);
  const before = addDays(week, -7);
  const missed = lastReview(reviews) !== null && !reviewed(reviews, before) && !reviewed(reviews, week);
  return missed && daysBetween(week, today) <= honorsSettings.lastWeekReviewUntil ? before : week;
}

export const inWeek = (instant: string | null, week: DateString) => instant !== null && weekStart(dateOf(instant)) === week;
export const finishedInWeek = (tasks: Task[], week: DateString) => tasks.filter((t) => inWeek(t.done_at, week)).length;

// Goal numbers ----------------------------------------------------------------
// There is no column for old goal numbers, so finishing a review adds one readable line to its first answer:
// "[Goal numbers that day: Reach more people 42; Remove barriers 2]". The next review compares with it.
const LINE = /\s*\[Goal numbers that day: (.*)\]\s*$/;
const plainTitle = (title: string) => title.replace(/[;[\]\s]+/g, " ").trim();

export const withoutGoalNumbers = (text: string) => text.replace(LINE, "");
export function withGoalNumbers(text: string, goals: Goal[]): string {
  const counted = goals.filter((g) => !g.done_at && g.measured && g.target_number !== null);
  const answer = withoutGoalNumbers(text).trim();
  if (!counted.length) return answer;
  return `${answer}\n\n[Goal numbers that day: ${counted.map((g) => `${plainTitle(g.title)} ${g.current_number}`).join("; ")}]`.trim();
}
/** The new answer, with the goal numbers that were saved with the old one. */
export const keepGoalNumbers = (old: string, answer: string) => `${withoutGoalNumbers(answer)}${LINE.exec(old)?.[0] ?? ""}`;
export function goalNumbersIn(text: string): Map<string, number> {
  const parts = LINE.exec(text)?.[1].split("; ") ?? [];
  return new Map(parts.map((p) => [p.slice(0, p.lastIndexOf(" ")), Number(p.slice(p.lastIndexOf(" ") + 1))]));
}

/** "42 of 120, up 14", "No change", "Finished this week" */
export function goalChange(goal: Goal, reviews: Review[], week: DateString): string {
  if (goal.done_at) return inWeek(goal.done_at, week) ? "Finished this week" : "Finished";
  if (!goal.measured || goal.target_number === null) return "No change";
  const n = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const before = finished(reviews).filter((r) => r.week_start < week).sort((a, b) => b.week_start.localeCompare(a.week_start))[0];
  const old = before && goalNumbersIn(before.moved).get(plainTitle(goal.title));
  // Nothing to compare with yet, so no change is claimed.
  if (old === undefined || Number.isNaN(old)) return goalWords(goal);
  const change = goal.current_number - old;
  return `${n(goal.current_number)} of ${n(goal.target_number)}, ${change === 0 ? "no change" : `${change > 0 ? "up" : "down"} ${n(Math.abs(change))}`}`;
}
