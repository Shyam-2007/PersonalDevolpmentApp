import { addDays, dateRange, daysBetween, weekdayLetter, type DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import type { PhilosophyInput } from "./types";

export const PRACTICE_DAYS = 7;

/** A practice that has not been closed: running for 7 days from the day it was picked, then over until it has a note. */
export type OpenPractice = {
  id: string;
  card: Row<"idea_cards">;
  over: boolean;
  /** 1 to 7. */
  day: number;
  doneCount: number;
  doneToday: boolean;
  days: { date: DateString; letter: string; done: boolean; isToday: boolean }[];
};

export function openPractice({ practices, ideaCards, today }: Pick<PhilosophyInput, "practices" | "ideaCards" | "today">): OpenPractice | null {
  const row = practices.filter((p) => !p.closed_at).sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
  const card = row && ideaCards.find((c) => c.id === row.idea_card_id);
  if (!row || !card) return null;
  const since = daysBetween(row.start_date, today);
  const days = dateRange(row.start_date, PRACTICE_DAYS).map((date) => ({
    date, letter: weekdayLetter(date), done: row.days_done.includes(date), isToday: date === today,
  }));
  return {
    id: row.id, card, days,
    over: since >= PRACTICE_DAYS,
    day: Math.min(PRACTICE_DAYS, Math.max(1, since + 1)),
    doneCount: days.filter((d) => d.done).length,
    doneToday: days.some((d) => d.isToday && d.done),
  };
}

/** The days done after ticking or unticking today. Null when today is not one of the 7 days. */
export function tickDay(practice: Pick<Row<"practices">, "start_date" | "days_done">, today: DateString, done: boolean): DateString[] | null {
  if (today < practice.start_date || today > addDays(practice.start_date, PRACTICE_DAYS - 1)) return null;
  const others = practice.days_done.filter((d) => d !== today);
  return done ? [...others, today].sort() : others;
}
