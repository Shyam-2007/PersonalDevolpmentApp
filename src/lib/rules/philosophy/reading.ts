import { addDays, dateRange, daysBetween, weekdayLetter, weekdayName, type DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import type { PhilosophyInput } from "./types";

type Book = Row<"books">;
type Log = Pick<Row<"reading_logs">, "book_id" | "date" | "from_page" | "to_page" | "updated_at">;

/** Pages read. A row where from_page equals to_page only marks a place, so it is not reading. */
const pagesIn = (log: Pick<Log, "from_page" | "to_page">) => log.to_page - log.from_page;

/** A book's logs, oldest first. */
const logsOf = (bookId: string, logs: Log[]) =>
  logs.filter((l) => l.book_id === bookId).sort((a, b) => a.date.localeCompare(b.date));

/** The last page logged. 0 before the first log. */
export const currentPage = (bookId: string, logs: Log[]): number => logsOf(bookId, logs).at(-1)?.to_page ?? 0;

/** Books being read, the one read most recently first. */
export function readingBooks({ books, readingLogs }: Pick<PhilosophyInput, "books" | "readingLogs">): Book[] {
  const last = (b: Book) => {
    const log = logsOf(b.id, readingLogs).at(-1);
    const started = b.started_on ?? "";
    // A book opened after its last log, or without any, counts from the day it was started.
    return log && log.date >= started ? `${log.date} ${new Date(log.updated_at).toISOString()}` : `${started} `;
  };
  return books.filter((b) => b.status === "reading").sort((a, b) => last(b).localeCompare(last(a)) || a.position - b.position);
}

/** The list of books to read, first one next. */
export const wantedBooks = (books: Book[]): Book[] =>
  books.filter((b) => b.status === "want").sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));

/** Finished books, newest first. */
export const finishedBooks = (books: Book[]): Book[] =>
  books.filter((b) => b.status === "finished").sort((a, b) => (b.finished_on ?? "").localeCompare(a.finished_on ?? "") || b.position - a.position);

/** The order on the bookshelf. Cover colors go round in this order. */
export const shelfOrder = (input: Pick<PhilosophyInput, "books" | "readingLogs">): Book[] =>
  [...readingBooks(input), ...wantedBooks(input.books), ...finishedBooks(input.books)];

export const readToday = (logs: Log[], today: DateString): boolean => logs.some((l) => l.date === today && pagesIn(l) > 0);

export type PageCheck = { kind: "ok"; page: number } | { kind: "back"; page: number } | { kind: "error"; message: string };

/** What a typed page number means: fine, a step back to ask about, or a mistake. */
export function checkPage(page: number, current: number, total: number | null): PageCheck {
  if (!Number.isInteger(page) || page < 0) return { kind: "error", message: "Enter the page as a whole number." };
  if (total !== null && page > total) return { kind: "error", message: `This book has ${total} pages. Check the number.` };
  if (page < current) return { kind: "back", page };
  // The last page still counts, in case the book was not marked finished the first time.
  if (page === current && page !== total) return { kind: "error", message: `You are already on page ${current}. Enter the page you reached.` };
  return { kind: "ok", page };
}

/**
 * Today's row after entering a page. Earlier days are never touched.
 * Going back to before today's reading leaves a place mark (from = to), so nothing counts as read today.
 */
export function logRow(bookId: string, logs: Log[], today: DateString, page: number): { from_page: number; to_page: number } {
  const own = logsOf(bookId, logs);
  const from = own.find((l) => l.date === today)?.from_page ?? currentPage(bookId, logs);
  return { from_page: Math.min(from, page), to_page: page };
}

/** The page the box starts at: today's pages further on, but never past the end. */
export const suggestedPage = (current: number, pagesPerDay: number, total: number | null): number =>
  Math.min(current + pagesPerDay, total ?? Infinity);

export type DayPages = { date: DateString; letter: string; pages: number | null };

/** Pages read on each of the last 7 days, ending today. Null when nothing was logged. */
export function pagesPerDay(logs: Log[], today: DateString): DayPages[] {
  return dateRange(addDays(today, -6), 7).map((date) => {
    const pages = logs.filter((l) => l.date === date).reduce((sum, l) => sum + pagesIn(l), 0);
    return { date, letter: weekdayLetter(date), pages: pages || null };
  });
}

/** "Pages read: Saturday 10, Tuesday not logged, today not logged yet" */
export const describePages = (days: DayPages[]): string =>
  `Pages read: ${days.map((d, i) => {
    const last = i === days.length - 1;
    return `${last ? "today" : weekdayName(d.date)} ${d.pages ?? (last ? "not logged yet" : "not logged")}`;
  }).join(", ")}`;

/**
 * When the book ends at the pace of the last 14 days, days without reading included.
 * An unread today is left out, because it is not over. Null when there is no pace yet, or it is over a year away.
 */
export function finishEstimate(book: Pick<Book, "id" | "total_pages" | "started_on">, logs: Log[], today: DateString): DateString | null {
  const own = logsOf(book.id, logs);
  if (!own.length || !book.total_pages) return null;
  const end = readToday(own, today) ? today : addDays(today, -1);
  const windowStart = addDays(end, -13);
  const before = own.filter((l) => l.date < windowStart).at(-1);
  const opened = book.started_on && book.started_on < own[0].date ? book.started_on : own[0].date;
  const start = before || opened < windowStart ? windowStart : opened;
  const days = daysBetween(start, end) + 1;
  const current = own.at(-1)!.to_page;
  // Net progress, so going back or fixing a wrong page does not count as fast reading.
  const read = current - (before?.to_page ?? own[0].from_page);
  if (days < 1 || read <= 0) return null;
  const daysLeft = Math.ceil(((book.total_pages - current) * days) / read);
  return daysLeft > 365 ? null : addDays(today, daysLeft);
}
