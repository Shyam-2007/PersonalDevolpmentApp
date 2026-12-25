import { daysBetween, monthDayShort, type DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";

export const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "Feb 3", with the year when it is another one. */
export const shortDate = (date: DateString, today: DateString): string =>
  `${monthDayShort(date)}${date.slice(0, 4) === today.slice(0, 4) ? "" : `, ${date.slice(0, 4)}`}`;

/** "Page 72 of 180" */
export const pageText = (page: number, total: number | null): string => (total ? `Page ${page} of ${total}` : `Page ${page}`);

/** "Plato’s Apology". The author is left out when the title starts with an article. */
export const bookName = ({ title, author }: Pick<Row<"books">, "title" | "author">): string =>
  author && !/^(the|an?)\s/i.test(title) ? `${author}’s ${title}` : title;

const withThe = new Set(["Apology", "Enchiridion", "Bhagavad Gita"]);
/** "From the Enchiridion." or "From Meditations." */
export const fromBook = (title: string): string => `From ${withThe.has(title) ? "the " : ""}${title}.`;

/** "180 pages in 26 days." Counts the first and the last day. */
export function finishedText(book: Pick<Row<"books">, "total_pages" | "started_on" | "finished_on">): string {
  const pages = book.total_pages ? count(book.total_pages, "page") : "";
  if (!book.started_on || !book.finished_on) return pages && `${pages}.`;
  const days = count(Math.max(1, daysBetween(book.started_on, book.finished_on) + 1), "day");
  return pages ? `${pages} in ${days}.` : `Read in ${days}.`;
}

/** A quote without the quotation marks around it, because the app adds its own. */
export function bareQuote(quote: string): string {
  const inner = quote.trim().match(/^["“”]([\s\S]*)["“”]$/)?.[1];
  return inner !== undefined && !/["“”]/.test(inner) ? inner.trim() : quote.trim();
}

/** The line to live by: the idea in Shyam's words, or the quote when there are none. */
export const ideaLine = (card: Pick<Row<"idea_cards">, "quote" | "meaning">): string => card.meaning.trim() || bareQuote(card.quote);

export const countWords = (...texts: string[]): number => texts.join(" ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Only web links are ever shown or saved. */
export function webLink(text: string | null): string | null {
  if (!text) return null;
  try {
    const url = new URL(text.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Project Gutenberg editions are free. Any other link is just an edition. */
export function linkLabel(url: string): string {
  return /(^|\.)gutenberg\.org$/.test(new URL(url).hostname) ? "Open the free edition" : "Open this edition";
}
