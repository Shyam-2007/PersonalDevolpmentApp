// Pure calculations only, no database calls. The order of the next actions is in section 10c of docs/PLAN.md.
import type { GoalSummary, NextAction } from "../types";
import { openPractice } from "./practice";
import { currentPage, finishedBooks, readingBooks, readToday, suggestedPage, wantedBooks } from "./reading";
import type { PhilosophyInput } from "./types";
import { bookName, count, ideaLine, pageText } from "./words";
export * from "./practice";
export * from "./reading";
export * from "./words";
export type * from "./types";

/** Starter books that take days, not a month. Their page count is not known before they are started. */
const shortBooks = new Set(["Apology", "Enchiridion"]);

/** Finished books without a saved response, newest first. */
export const booksToAnswer = ({ books, responses }: Pick<PhilosophyInput, "books" | "responses">) =>
  finishedBooks(books).filter((b) => !responses.some((r) => r.book_id === b.id && r.finished_at));

function nextAction(input: PhilosophyInput): NextAction {
  const { today, week } = input;
  const action = (key: string, title: string, detail: string, buttonLabel: string | null, href: string, more?: Partial<NextAction>): NextAction =>
    ({ key, title, detail, minutes: null, buttonLabel, href, done: false, ...more });

  const book = readingBooks(input)[0];
  if (!book) {
    const next = wantedBooks(input.books)[0];
    if (!next) return action("add-book", "Add your next book", "Your list is empty.", "Add a book", "/philosophy/bookshelf?new=book");
    return action("start-book", `Start ${bookName(next)}`,
      shortBooks.has(next.title) ? "It is short, so it will take days, not a month." : "It is next on your list.",
      "Start reading", "/philosophy?log=pages");
  }

  const page = currentPage(book.id, input.readingLogs);
  if (!readToday(input.readingLogs, today)) {
    if (week.mode === "heavy") {
      return action("read", `Read for ${week.heavyDailyMinutes} minutes, from page ${page + 1}`,
        `${book.title}. Heavy class week, so this is enough.`, "Log my page", "/philosophy?log=pages", { minutes: week.heavyDailyMinutes });
    }
    const pages = Math.max(1, suggestedPage(page, input.pagesPerDay, book.total_pages) - page);
    const minutes = Math.round((week.philosophyMinutes / 7) * (pages / input.pagesPerDay)) || null;
    return action("read", `Read ${count(pages, "page")}, from page ${page + 1}`,
      minutes ? `${book.title}, about ${minutes} min` : book.title, "Log my page", "/philosophy?log=pages", { minutes });
  }

  const practice = openPractice(input);
  if (practice?.over) {
    return action("practice-note", "How did it go?", `“${ideaLine(practice.card)}” You did it ${practice.doneCount} of ${practice.days.length} days.`,
      "Write a note", "/philosophy?note=practice");
  }
  const unanswered = booksToAnswer(input)[0];
  if (unanswered) {
    return action("write-response", "Write your one page", `${unanswered.title}. Three short parts, and less is fine.`,
      "Write one page", `/philosophy/books/${unanswered.id}#response`);
  }
  if (!practice) {
    return input.ideaCards.length
      ? action("pick-idea", "Pick one idea to live", "Try it for 7 days, one tick a day.", "Pick an idea", "/philosophy/ideas")
      : action("pick-idea", "Pick one idea to live", "Save an idea from your reading first.", "Save an idea", "/philosophy/ideas?new=idea");
  }
  return action("done", "Done for today", `Tomorrow starts at page ${page + 1}.`, null, "/philosophy", { done: true });
}

export function summarizePhilosophy(input: PhilosophyInput): GoalSummary {
  const book = readingBooks(input)[0];
  const page = book ? currentPage(book.id, input.readingLogs) : 0;
  return {
    next: nextAction(input),
    progress: book ? { value: book.total_pages ? Math.min(1, page / book.total_pages) : 0, text: pageText(page, book.total_pages) } : null,
  };
}
