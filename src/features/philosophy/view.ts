import type { Row } from "@/lib/db/rows";
import { currentPage, finishEstimate, pageText, readingBooks, shelfOrder, shortDate, suggestedPage, type PhilosophyInput } from "@/lib/rules/philosophy";
import type { IdeaBooks, IdeaCard } from "./idea-form";
import type { LogBook } from "./page-box";

export const tabs = [
  { href: "/philosophy", title: "Today" }, { href: "/philosophy/bookshelf", title: "Bookshelf" }, { href: "/philosophy/ideas", title: "Ideas" },
];

export function logBook(book: Row<"books">, input: PhilosophyInput): LogBook {
  const page = currentPage(book.id, input.readingLogs);
  return { id: book.id, title: book.title, page, total: book.total_pages, start: suggestedPage(page, input.pagesPerDay, book.total_pages) };
}

export const startable = (b: Row<"books">) => ({ id: b.id, title: b.title, total: b.total_pages, url: b.url });

/** "Page 72 of 180. At this pace, done around Feb 24." */
export function progressText(book: Row<"books">, input: PhilosophyInput): string {
  const done = finishEstimate(book, input.readingLogs, input.today);
  return `${pageText(currentPage(book.id, input.readingLogs), book.total_pages)}.${done ? ` At this pace, done around ${shortDate(done, input.today)}.` : ""}`;
}

/** Books for the idea form. A new card starts with `book`, or with the one being read. */
export function ideaBooks(input: PhilosophyInput, book: Row<"books"> | undefined = readingBooks(input)[0]): IdeaBooks {
  return {
    books: shelfOrder(input).map((b) => ({ id: b.id, title: b.title })), bookId: book?.id ?? null,
    page: (book?.status === "reading" && currentPage(book.id, input.readingLogs)) || null,
  };
}

export const ideaCard = (c: Row<"idea_cards">): IdeaCard =>
  ({ id: c.id, quote: c.quote, meaning: c.meaning, why: c.why, stance: c.stance, page: c.page, bookId: c.book_id });
