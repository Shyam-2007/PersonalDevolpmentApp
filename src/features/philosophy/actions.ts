"use server";

import { revalidatePath } from "next/cache";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError } from "@/lib/db/result";
import type { Enums } from "@/lib/db/rows";
import { requireUser, type Db } from "@/lib/db/server";
import { checkPage, currentPage, logRow, tickDay, wantedBooks, webLink } from "@/lib/rules/philosophy";

const gone = "That is not there any more. Reload the page.";
function text(value: unknown, name: string, max: number, optional = false): string {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean && !optional) throw new UserError(`${name} cannot be empty.`);
  if (clean.length > max) throw new UserError(`${name} is too long. Keep it under ${max.toLocaleString("en-US")} characters.`);
  return clean;
}
function id(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) throw new UserError(gone);
  return value;
}
function pages(value: unknown, name: string): number {
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > 20_000) throw new UserError(`${name} needs to be a whole number, 1 or more.`);
  return value as number;
}
function link(value: unknown): string | null {
  const typed = text(value, "Link", 2000, true);
  const url = webLink(typed);
  if (typed && !url) throw new UserError("The link needs to start with http:// or https://.");
  return url;
}
/** For writes that must hit a row. */
function found(rows: unknown[]) {
  if (!rows.length) throw new UserError(gone);
}
const show = () => revalidatePath("/", "layout");

async function readBook(db: Db, bookId: string) {
  const [book, logs] = await Promise.all([
    db.from("books").select("*").eq("id", id(bookId)).maybeSingle().then(check),
    db.from("reading_logs").select("*").eq("book_id", bookId).order("date", { ascending: false }).then(must),
  ]);
  if (!book) throw new UserError(gone);
  return { book, logs };
}

/** Saves the page reached. The last page finishes the book, and going back opens it again. */
export async function logPage(bookId: string, page: number, goBack = false) {
  return runAction(async () => {
    const { db } = await requireUser();
    const { today } = await getNow();
    const { book, logs } = await readBook(db, bookId);
    if (book.status === "want") throw new UserError("Start this book first.");
    const before = currentPage(bookId, logs);
    const checked = checkPage(page, before, book.total_pages);
    if (checked.kind === "error") throw new UserError(checked.message);
    if (checked.kind === "back" && !goBack) throw new UserError(`You were on page ${before}. Reload the page to go back.`);

    if (page !== before) {
      await db.from("reading_logs").upsert({ book_id: bookId, date: today, ...logRow(bookId, logs, today, page) }, { onConflict: "book_id,date" }).then(check);
    }
    const finished = page === book.total_pages;
    if (finished !== (book.status === "finished")) {
      await db.from("books").update(finished ? { status: "finished", finished_on: today } : { status: "reading", finished_on: null }).eq("id", bookId).then(check);
    }
    show();
    return { finished, before };
  });
}

export async function startBook(bookId: string, input: { totalPages: number; startPage: number }) {
  return runAction(async () => {
    const total_pages = pages(input.totalPages, "Total pages");
    const start = pages(input.startPage, "Starting page");
    if (start > total_pages) throw new UserError(`This book has ${total_pages} pages. Check the starting page.`);
    const { db } = await requireUser();
    const { today } = await getNow();
    await db.from("books").update({ status: "reading", total_pages, started_on: today, finished_on: null })
      .eq("id", id(bookId)).eq("status", "want").select("id").then(must).then(found);
    // Starting further in leaves a place mark, which does not count as reading.
    if (start > 1) {
      await db.from("reading_logs").upsert({ book_id: bookId, date: today, from_page: start - 1, to_page: start - 1 }, { onConflict: "book_id,date" }).then(check);
    }
    show();
    return null;
  });
}

/** Takes back a start, as long as nothing was read. */
export async function putBackBook(bookId: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    const { logs } = await readBook(db, bookId);
    if (logs.some((l) => l.to_page > l.from_page)) throw new UserError("You have already read some of this book, so it stays open.");
    await db.from("reading_logs").delete().eq("book_id", bookId).then(check);
    await db.from("books").update({ status: "want", started_on: null }).eq("id", bookId).then(check);
    show();
    return null;
  });
}

export type BookInput = { title: string; author: string; totalPages: number | null; url: string };
const bookFields = (input: BookInput) => ({
  title: text(input.title, "Title", 300), author: text(input.author, "Author", 200, true),
  total_pages: input.totalPages === null ? null : pages(input.totalPages, "Total pages"), url: link(input.url),
});

export async function addBook(input: BookInput) {
  return runAction(async () => {
    const row = bookFields(input);
    const { db } = await requireUser();
    const last = await db.from("books").select("position").order("position", { ascending: false }).limit(1).then(must);
    await db.from("books").insert({ ...row, position: (last[0]?.position ?? 0) + 1 }).then(check);
    show();
    return null;
  });
}

export async function saveBook(bookId: string, input: BookInput) {
  return runAction(async () => {
    const row = bookFields(input);
    const { db } = await requireUser();
    const { today } = await getNow();
    const { book, logs } = await readBook(db, bookId);
    const page = currentPage(bookId, logs);
    if (book.status !== "want" && row.total_pages === null) throw new UserError("Total pages cannot be empty once you have started.");
    if (row.total_pages !== null && row.total_pages < page) throw new UserError(`You are on page ${page}, so the book needs at least that many pages.`);
    const reachedEnd = book.status === "reading" && row.total_pages === page;
    await db.from("books").update({ ...row, ...(reachedEnd && { status: "finished" as const, finished_on: today }) }).eq("id", bookId).then(check);
    show();
    return null;
  });
}

/** Its reading log and response go with it. Idea cards stay, without a book. */
export async function removeBook(bookId: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    await db.from("books").delete().eq("id", id(bookId)).select("id").then(must).then(found);
    show();
    return null;
  });
}

/** Moves a book one place up or down in the list to read. */
export async function moveBook(bookId: string, by: -1 | 1) {
  return runAction(async () => {
    const { db } = await requireUser();
    const list = wantedBooks(await db.from("books").select("*").eq("status", "want").then(must));
    const at = list.findIndex((b) => b.id === id(bookId));
    if (at < 0) throw new UserError(gone);
    const to = at + (by === 1 ? 1 : -1);
    if (to < 0 || to >= list.length) return null;
    [list[at], list[to]] = [list[to], list[at]];
    for (const [i, b] of list.entries()) {
      if (b.position !== i + 1) await db.from("books").update({ position: i + 1 }).eq("id", b.id).then(check);
    }
    show();
    return null;
  });
}

export type IdeaInput = { quote: string; bookId: string | null; page: number | null; meaning: string; stance: Enums<"stance">; why: string };

/** Adds an idea card, or changes one when ideaId is given. */
export async function saveIdea(ideaId: string | null, input: IdeaInput) {
  return runAction(async () => {
    const row = {
      quote: text(input.quote, "Quote", 5000, true), meaning: text(input.meaning, "What it means", 5000, true), why: text(input.why, "Why", 2000, true),
      book_id: input.bookId === null ? null : id(input.bookId), page: input.page === null ? null : pages(input.page, "Page"), stance: input.stance,
    };
    if (!row.quote && !row.meaning) throw new UserError("Write the quote or what it means to you.");
    if (!["agree", "disagree", "unsure"].includes(row.stance)) throw new UserError("Pick agree, disagree or unsure.");
    const { db } = await requireUser();
    if (ideaId === null) await db.from("idea_cards").insert(row).then(check);
    else await db.from("idea_cards").update(row).eq("id", id(ideaId)).select("id").then(must).then(found);
    show();
    return null;
  });
}

export async function deleteIdea(ideaId: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    await db.from("idea_cards").delete().eq("id", id(ideaId)).select("id").then(must).then(found);
    show();
    return null;
  });
}

/** Starts a 7-day practice today. One runs at a time, so any open one is closed. */
export async function startPractice(ideaId: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    const { today, instant } = await getNow();
    const card = await db.from("idea_cards").select("id").eq("id", id(ideaId)).maybeSingle().then(check);
    if (!card) throw new UserError(gone);
    await db.from("practices").update({ closed_at: instant.toISOString() }).is("closed_at", null).then(check);
    await db.from("practices").insert({ idea_card_id: ideaId, start_date: today }).then(check);
    show();
    return null;
  });
}

export async function setPracticeToday(practiceId: string, done: boolean) {
  return runAction(async () => {
    const { db } = await requireUser();
    const { today } = await getNow();
    const practice = await db.from("practices").select("*").eq("id", id(practiceId)).is("closed_at", null).maybeSingle().then(check);
    if (!practice) throw new UserError(gone);
    const days_done = tickDay(practice, today, done);
    if (!days_done) throw new UserError("These 7 days are over. Reload the page to write your note.");
    await db.from("practices").update({ days_done }).eq("id", practiceId).then(check);
    show();
    return null;
  });
}

/** Closes a finished practice week. The note may be empty. */
export async function closePractice(practiceId: string, note: string) {
  return runAction(async () => {
    const reflection = text(note, "Your note", 5000, true);
    const { db } = await requireUser();
    const { instant } = await getNow();
    await db.from("practices").update({ reflection, closed_at: instant.toISOString() }).eq("id", id(practiceId)).select("id").then(must).then(found);
    show();
    return null;
  });
}

export type ResponsePart = "claim" | "argument" | "best_reply";

/** Saves one part while typing. book_id is unique, so a book never gets a second response. */
export async function saveResponsePart(bookId: string, part: ResponsePart, value: string) {
  return runAction(async () => {
    const clean = text(value, "This part", 20_000, true);
    const row = part === "claim" ? { claim: clean } : part === "argument" ? { argument: clean } : part === "best_reply" ? { best_reply: clean } : null;
    if (!row) throw new UserError(gone);
    const { db } = await requireUser();
    await db.from("book_responses").upsert({ book_id: id(bookId), ...row }, { onConflict: "book_id" }).then(check);
    show();
    return null;
  });
}

export async function finishResponse(bookId: string, parts: Record<ResponsePart, string>) {
  return runAction(async () => {
    const row = {
      claim: text(parts.claim, "Part 1", 20_000, true), argument: text(parts.argument, "Part 2", 20_000, true), best_reply: text(parts.best_reply, "Part 3", 20_000, true),
    };
    if (!row.claim && !row.argument && !row.best_reply) throw new UserError("Write at least one part first.");
    const { db } = await requireUser();
    const { instant } = await getNow();
    await db.from("book_responses").upsert({ book_id: id(bookId), ...row, finished_at: instant.toISOString() }, { onConflict: "book_id" }).then(check);
    show();
    return null;
  });
}
