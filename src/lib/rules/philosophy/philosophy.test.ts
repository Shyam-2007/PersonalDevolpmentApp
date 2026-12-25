import { describe, expect, test } from "vitest";
import { addDays } from "@/lib/dates";
import {
  bareQuote, bookName, checkPage, countWords, currentPage, describePages, finishedText, finishEstimate, fromBook, ideaLine, linkLabel, logRow, openPractice,
  pagesPerDay, readingBooks, shelfOrder, shortDate, suggestedPage, summarizePhilosophy, tickDay, wantedBooks, webLink, type PhilosophyInput,
} from ".";

const today = "2027-02-12"; // a Friday
const day = (n: number) => addDays(today, n);
const base = { user_id: "u", created_at: "2027-01-01T00:00:00Z", updated_at: "2027-01-01T00:00:00Z" };
type Book = PhilosophyInput["books"][number];
type Log = PhilosophyInput["readingLogs"][number];
type Card = PhilosophyInput["ideaCards"][number];
type Practice = PhilosophyInput["practices"][number];

const book = (id: string, more: Partial<Book> = {}): Book =>
  ({ ...base, id, title: id, author: "", position: 1, status: "want", total_pages: null, started_on: null, finished_on: null, url: null, ...more });
const open = (id: string, more: Partial<Book> = {}) => book(id, { status: "reading", total_pages: 180, started_on: day(-8), ...more });
const finished = (id: string, more: Partial<Book> = {}) => book(id, { status: "finished", total_pages: 60, started_on: day(-20), finished_on: day(-9), ...more });
/** [day, from, to] */
const logs = (bookId: string, ...rows: [number, number, number, string?][]): Log[] =>
  rows.map(([n, from_page, to_page, at]) => ({ ...base, id: `${bookId}${n}`, book_id: bookId, date: day(n), from_page, to_page, minutes: null, updated_at: at ?? base.updated_at }));
const card = (id: string, more: Partial<Card> = {}): Card =>
  ({ ...base, id, book_id: null, quote: "A quote", page: null, meaning: `Meaning of ${id}`, stance: "agree", why: "", ...more });
const practice = (start: number, done: number[] = [], more: Partial<Practice> = {}): Practice =>
  ({ ...base, id: "p", idea_card_id: "idea", start_date: day(start), days_done: done.map(day), reflection: "", closed_at: null, ...more });
const answer = (book_id: string, finished_at: string | null) => ({ ...base, id: `r-${book_id}`, book_id, claim: "c", argument: "", best_reply: "", finished_at });

function input(more: Partial<PhilosophyInput> = {}, mode: "normal" | "heavy" = "normal"): PhilosophyInput {
  return {
    today, books: [], readingLogs: [], ideaCards: [card("idea")], responses: [], practices: [practice(-3)], pagesPerDay: 10, ...more,
    week: {
      mode, setByHand: false, classMinutes: 0, weeklyBudget: 1050, clubMinutes: 90, aiMinutes: 150,
      philosophyMinutes: mode === "heavy" ? 70 : 140, heavyDailyMinutes: 10, suggestPause: false, saveHeavy: false,
    },
  };
}
const next = (more: Partial<PhilosophyInput>, mode?: "normal" | "heavy") => summarizePhilosophy(input(more, mode)).next;
const read = logs("Meditations", [-1, 62, 72], [0, 72, 82]);

describe("next action, first match wins", () => {
  // Everything after rule 1 is also true here, so each step shows that the earlier rule wins.
  const everything = { books: [open("Meditations"), finished("Enchiridion")], practices: [practice(-7, [-7, -6, -5, -4, -3])] };

  test("1. no book being read", () => {
    const books = [finished("Enchiridion"), book("Gita", { position: 4 }), book("Apology", { position: 1, author: "Plato" })];
    expect(next({ ...everything, books })).toMatchObject({
      key: "start-book", title: "Start Plato’s Apology", detail: "It is short, so it will take days, not a month.", minutes: null, buttonLabel: "Start reading", done: false,
    });
    expect(next({ ...everything, books: [book("Gita")] })).toMatchObject({ title: "Start Gita", detail: "It is next on your list." });
    expect(next({ books, readingLogs: logs("Enchiridion", [0, 50, 60]) }).key).toBe("start-book");
  });
  test("1. an empty list asks for a book", () => {
    expect(next({ books: [] }).key).toBe("add-book");
    expect(next({ books: [finished("Enchiridion")] }).key).toBe("add-book");
  });
  test("2. today's reading in a normal week", () => {
    expect(next({ ...everything, readingLogs: logs("Meditations", [-1, 62, 72]) })).toMatchObject({
      key: "read", title: "Read 10 pages, from page 73", detail: "Meditations, about 20 min", minutes: 20, href: "/philosophy?log=pages",
    });
    expect(next(everything).title).toBe("Read 10 pages, from page 1");
  });
  test("2. today's reading in a heavy week", () => {
    expect(next({ ...everything, readingLogs: logs("Meditations", [-1, 62, 72]) }, "heavy")).toMatchObject({
      key: "read", title: "Read for 10 minutes, from page 73", detail: "Meditations. Heavy class week, so this is enough.", minutes: 10, buttonLabel: "Log my page",
    });
    expect(next({ ...everything, readingLogs: read }, "heavy").key).toBe("practice-note");
  });
  test("2. never asks for more pages than are left", () => {
    expect(next({ ...everything, readingLogs: logs("Meditations", [-1, 0, 176]) })).toMatchObject({ title: "Read 4 pages, from page 177", minutes: 8 });
    expect(next({ ...everything, readingLogs: logs("Meditations", [-1, 0, 179]) }).title).toBe("Read 1 page, from page 180");
    expect(next({ ...everything, readingLogs: logs("Meditations", [-1, 0, 170]) }).title).toBe("Read 10 pages, from page 171");
  });
  test("2. a place mark is not reading", () => {
    expect(next({ ...everything, readingLogs: logs("Meditations", [0, 49, 49]) }).title).toBe("Read 10 pages, from page 50");
  });
  test("3. a practice week without a note, from day 8", () => {
    expect(next({ ...everything, readingLogs: read })).toMatchObject({ key: "practice-note", title: "How did it go?", detail: "“Meaning of idea” You did it 5 of 7 days." });
    expect(next({ ...everything, readingLogs: read, practices: [practice(-6)] }).key).toBe("write-response");
  });
  test("4. a finished book without a response, newest first", () => {
    const more = { ...everything, readingLogs: read, practices: [] };
    expect(next(more)).toMatchObject({ key: "write-response", title: "Write your one page", href: "/philosophy/books/Enchiridion#response" });
    expect(next({ ...more, responses: [answer("Enchiridion", null)] }).key).toBe("write-response");
    expect(next({ ...more, responses: [answer("Enchiridion", "2027-02-05T00:00:00Z")] }).key).toBe("pick-idea");
    expect(next({ ...more, books: [...more.books, finished("Newer", { finished_on: day(-2) })] }).href).toContain("Newer");
  });
  test("5. no practice this week", () => {
    const more = { books: [open("Meditations")], readingLogs: read };
    expect(next({ ...more, practices: [] })).toMatchObject({ key: "pick-idea", buttonLabel: "Pick an idea" });
    expect(next({ ...more, practices: [], ideaCards: [] })).toMatchObject({ key: "pick-idea", href: "/philosophy/ideas?new=idea" });
    expect(next({ ...more, practices: [practice(-8, [], { closed_at: "2027-02-12T00:00:00Z" })] }).key).toBe("pick-idea");
  });
  test("6. everything done", () => {
    for (const mode of ["normal", "heavy"] as const) {
      expect(next({ books: [open("Meditations")], readingLogs: read }, mode)).toMatchObject({
        key: "done", title: "Done for today", detail: "Tomorrow starts at page 83.", buttonLabel: null, done: true,
      });
    }
  });
});

test("progress is about the book read most recently", () => {
  expect(summarizePhilosophy(input({ books: [open("Meditations")], readingLogs: logs("Meditations", [-1, 0, 72]) })).progress).toEqual({ value: 0.4, text: "Page 72 of 180" });
  expect(summarizePhilosophy(input({ books: [open("Meditations")] })).progress).toEqual({ value: 0, text: "Page 0 of 180" });
  expect(summarizePhilosophy(input({ books: [book("Apology")] })).progress).toBeNull();
});

test("with two open books the one read last comes first", () => {
  const books = [open("A", { position: 1, started_on: day(-9) }), open("B", { position: 2, started_on: day(-9) })];
  const order = (readingLogs: Log[], list = books) => readingBooks({ books: list, readingLogs }).map((b) => b.id);
  expect(order([...logs("A", [-1, 0, 5]), ...logs("B", [-2, 0, 5])])).toEqual(["A", "B"]);
  expect(order([...logs("A", [-3, 0, 5]), ...logs("B", [-2, 0, 5])])).toEqual(["B", "A"]);
  expect(order([...logs("A", [0, 0, 5, "2027-02-12T18:00:00Z"]), ...logs("B", [0, 0, 5, "2027-02-12T19:00:00Z"])])).toEqual(["B", "A"]);
  expect(order(logs("A", [-1, 0, 5]), [books[0], open("B", { started_on: today })])).toEqual(["B", "A"]);
  // Reading either one counts as today's reading.
  expect(next({ books, readingLogs: [...logs("A", [-1, 0, 5]), ...logs("B", [0, 0, 8])] })).toMatchObject({ key: "done", detail: "Tomorrow starts at page 9." });
});

test("the shelf goes reading, want to read, finished", () => {
  const books = [finished("old", { finished_on: day(-30) }), finished("new"), open("now"), book("second", { position: 5 }), book("first", { position: 4 })];
  expect(shelfOrder({ books, readingLogs: [] }).map((b) => b.id)).toEqual(["now", "first", "second", "new", "old"]);
  expect(wantedBooks([book("b"), book("a")]).map((b) => b.id)).toEqual(["a", "b"]);
});

describe("logging a page", () => {
  test("checks the number", () => {
    expect(checkPage(82, 72, 180)).toEqual({ kind: "ok", page: 82 });
    expect(checkPage(180, 72, 180).kind).toBe("ok");
    expect(checkPage(181, 72, 180)).toEqual({ kind: "error", message: "This book has 180 pages. Check the number." });
    expect(checkPage(71, 72, 180)).toEqual({ kind: "back", page: 71 });
    expect(checkPage(0, 72, 180).kind).toBe("back");
    expect(checkPage(180, 180, 180).kind).toBe("ok");
    for (const wrong of [72, -1, 72.5, NaN]) expect(checkPage(wrong, 72, 180).kind).toBe("error");
    expect(checkPage(5000, 72, null).kind).toBe("ok");
  });
  const before = logs("b", [-2, 0, 62], [-1, 62, 72]);
  const withToday = [...before, ...logs("b", [0, 72, 82])];
  test("starts from the page before, and changes the same row later that day", () => {
    expect(logRow("b", before, today, 82)).toEqual({ from_page: 72, to_page: 82 });
    expect(logRow("b", withToday, today, 90)).toEqual({ from_page: 72, to_page: 90 });
    expect(logRow("b", [], today, 12)).toEqual({ from_page: 0, to_page: 12 });
    expect(logRow("other", withToday, today, 12)).toEqual({ from_page: 0, to_page: 12 });
  });
  test("going back shortens today, or leaves a place mark", () => {
    expect(logRow("b", withToday, today, 75)).toEqual({ from_page: 72, to_page: 75 });
    expect(logRow("b", withToday, today, 72)).toEqual({ from_page: 72, to_page: 72 });
    expect(logRow("b", withToday, today, 60)).toEqual({ from_page: 60, to_page: 60 });
    expect(logRow("b", before, today, 60)).toEqual({ from_page: 60, to_page: 60 });
    const after = [...before, ...logs("b", [0, 60, 60])];
    expect(currentPage("b", after)).toBe(60);
    expect(pagesPerDay(after, today).slice(-3).map((d) => d.pages)).toEqual([62, 10, null]);
  });
  test("the box starts at today's pages, never past the end", () => {
    expect(suggestedPage(72, 10, 180)).toBe(82);
    expect(suggestedPage(175, 10, 180)).toBe(180);
    expect(suggestedPage(72, 15, null)).toBe(87);
  });
});

test("the chart has 7 days and a dash is never a zero", () => {
  const days = pagesPerDay([...logs("a", [-7, 0, 99], [-6, 0, 10], [-5, 10, 18], [-3, 18, 18]), ...logs("b", [-5, 0, 2])], today);
  expect(days.map((d) => d.pages)).toEqual([10, 10, null, null, null, null, null]);
  expect(days.map((d) => d.letter).join("")).toBe("SSMTWTF");
  expect(describePages(days)).toBe("Pages read: Saturday 10, Sunday 10, Monday not logged, Tuesday not logged, Wednesday not logged, Thursday not logged, today not logged yet");
});

describe("finish estimate", () => {
  const b = { id: "b", total_pages: 180, started_on: day(-8) };
  test("uses the pace since the start, without an unread today", () => {
    expect(finishEstimate(b, logs("b", [-8, 0, 12], [-1, 12, 72]), today)).toBe(day(12)); // 9 pages a day, 108 left
    expect(finishEstimate(b, logs("b", [-8, 0, 12], [-1, 12, 72], [0, 72, 90]), today)).toBe(day(9)); // 10 a day, 90 left
  });
  test("looks back 14 days only", () => {
    const old = { ...b, started_on: day(-40) };
    expect(finishEstimate(old, logs("b", [-40, 0, 100], [-14, 100, 114]), today)).toBe(day(66)); // 1 a day
    expect(finishEstimate(old, logs("b", [-40, 0, 100], [-15, 100, 114]), today)).toBeNull();
    expect(finishEstimate(old, logs("b", [-15, 0, 100], [-1, 100, 114]), today)).toBe(day(66));
  });
  test("going back is not fast reading, and starting further in is not reading", () => {
    expect(finishEstimate(b, logs("b", [-8, 0, 172], [-1, 72, 72]), today)).toBe(day(12));
    expect(finishEstimate({ ...b, started_on: day(-2) }, logs("b", [-2, 99, 99], [-1, 99, 119]), today)).toBe(day(7)); // 10 a day, 61 left
  });
  test("says nothing without a pace", () => {
    expect(finishEstimate(b, [], today)).toBeNull();
    expect(finishEstimate({ ...b, started_on: today }, logs("b", [0, 49, 49]), today)).toBeNull();
    expect(finishEstimate({ ...b, total_pages: null }, logs("b", [-1, 0, 10]), today)).toBeNull();
    expect(finishEstimate({ ...b, total_pages: 20_000 }, logs("b", [-1, 0, 1]), today)).toBeNull();
  });
});

describe("a practice week", () => {
  const state = (p: Practice[], on = today) => openPractice({ practices: p, ideaCards: [card("idea")], today: on });
  test("runs 7 days from the day it was picked", () => {
    let row = practice(0);
    for (let n = 0; n < 7; n++) {
      expect(state([row], day(n))).toMatchObject({ day: n + 1, over: false, doneToday: false, doneCount: n });
      row = { ...row, days_done: tickDay(row, day(n), true)! };
      expect(state([row], day(n))).toMatchObject({ doneToday: true, doneCount: n + 1 });
    }
    expect(state([row], day(7))).toMatchObject({ day: 7, over: true, doneCount: 7 });
    expect(tickDay(row, day(7), true)).toBeNull();
    expect(state([{ ...row, closed_at: "2027-02-19T00:00:00Z" }], day(7))).toBeNull();
  });
  test("one tick a day, and it can be taken back", () => {
    const row = practice(-1, [-1, 0]);
    expect(tickDay(row, today, true)).toEqual([day(-1), today]);
    expect(tickDay(row, today, false)).toEqual([day(-1)]);
    expect(tickDay(row, day(-2), true)).toBeNull();
  });
  test("a deleted idea leaves no practice", () => {
    expect(openPractice({ practices: [practice(0)], ideaCards: [], today })).toBeNull();
    expect(state([])).toBeNull();
  });
});

test("words", () => {
  expect(bookName({ title: "The Republic", author: "Plato" })).toBe("The Republic");
  expect(bookName({ title: "Theaetetus", author: "Plato" })).toBe("Plato’s Theaetetus");
  expect(fromBook("Enchiridion")).toBe("From the Enchiridion.");
  expect(fromBook("Meditations")).toBe("From Meditations.");
  expect(finishedText({ total_pages: 180, started_on: day(-25), finished_on: today })).toBe("180 pages in 26 days.");
  expect(finishedText({ total_pages: 1, started_on: today, finished_on: today })).toBe("1 page in 1 day.");
  expect(finishedText({ total_pages: null, started_on: null, finished_on: null })).toBe("");
  expect(shortDate("2027-02-03", today)).toBe("Feb 3");
  expect(shortDate("2026-12-30", today)).toBe("Dec 30, 2026");
  expect(bareQuote(" “Know thyself.” ")).toBe("Know thyself.");
  expect(bareQuote("“Yes” and “no”")).toBe("“Yes” and “no”");
  expect(ideaLine({ quote: "“Q”", meaning: " " })).toBe("Q");
  expect(countWords("We suffer from our judgments, and those are ours to change.", "", " ")).toBe(11);
  expect(countWords("one – two", "\nthree")).toBe(3);
});

test("only web links", () => {
  for (const bad of [null, "", "javascript:alert(1)", "data:text/html,x", "gutenberg.org/ebooks/1656", "ftp://x.org"]) expect(webLink(bad)).toBeNull();
  expect(webLink(" https://www.gutenberg.org/ebooks/1656 ")).toBe("https://www.gutenberg.org/ebooks/1656");
  expect(linkLabel("https://www.gutenberg.org/ebooks/1656")).toBe("Open the free edition");
  expect(linkLabel("https://notgutenberg.org/1")).toBe("Open this edition");
});
