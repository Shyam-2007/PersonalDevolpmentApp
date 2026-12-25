import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, instantAt } from "../src/lib/dates";
import type { Database } from "../src/lib/db/types";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot, setNow, signInAs } from "./test-user";

type Db = SupabaseClient<Database>;
const day = (n: number) => addDays(SAMPLE_DAY, n);
const evening = (n: number) => instantAt(day(n), "17:00").toISOString();
function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
const top = (page: Page) => page.locator("main section").first();
const sheet = (page: Page) => page.getByRole("dialog");
const bookNamed = async (db: Db, title: string) => ok(await db.from("books").select("*").eq("title", title).single());
const logsOf = async (db: Db, title: string) =>
  ok(await db.from("reading_logs").select("date, from_page, to_page").eq("book_id", (await bookNamed(db, title)).id).order("date"));
const change = async (db: Db, title: string, values: Database["public"]["Tables"]["books"]["Update"]) =>
  void ok(await db.from("books").update(values).eq("title", title).select());
const startApology = async (page: Page, total: string, start = "1") => {
  await page.getByLabel("Total pages in your copy").fill(total);
  await page.getByLabel("Starting page").fill(start);
  await sheet(page).getByRole("button", { name: "Start", exact: true }).click();
  await expect(sheet(page)).toHaveCount(0);
};

test("the main screens match the mockups", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  await page.goto("/philosophy");
  await expect(top(page).getByText("Read 10 pages, from page 73")).toBeVisible();
  await expect(top(page).getByLabel("I’m on page")).toHaveValue("82");
  await expect(page.getByText("Page 72 of 180. At this pace, done around Feb 24.")).toBeVisible();
  await expect(page.getByText("50 pages in 7 days. A dash means nothing was logged.")).toBeVisible();
  await expect(page.getByText("From the Enchiridion. Day 4 of 7.")).toBeVisible();
  await expect(page.getByText("About 140 min for reading, 10 pages a day")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "philosophy-today");

  await page.getByRole("link", { name: "Bookshelf" }).click();
  await expect(page.getByText("4 books")).toBeVisible();
  await expect(page.getByText("Finished Feb 3, 3 ideas")).toBeVisible();
  await expect(page.getByText("Response done")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "philosophy-bookshelf");

  await page.getByRole("link", { name: /^Enchiridion/ }).click();
  await expect(page.getByText("Finished February 3")).toBeVisible();
  await expect(page.getByText("11 words so far. Saved as you type.")).toBeVisible();
  const link = page.getByRole("link", { name: /Open the free edition/ });
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expectNoSidewaysScroll(page);
  await screenshot(page, "philosophy-book");

  await page.getByRole("link", { name: "See all 3" }).click();
  await expect(page.getByLabel("Book", { exact: true })).toHaveValue((await bookNamed(db, "Enchiridion")).id);
  await expect(page.getByRole("heading", { name: "What it means" })).toHaveCount(3);
  await page.goto("/philosophy/ideas");
  await expect(page.getByText("5 saved")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "philosophy-ideas");

  await page.goto(`/philosophy/books/${(await bookNamed(db, "Meditations")).id}`);
  await expect(page.getByText("At this pace, done around Feb 24.")).toBeVisible();
  await screenshot(page, "philosophy-book-reading");
  await page.goto(`/philosophy/books/${(await bookNamed(db, "Bhagavad Gita")).id}`);
  await expect(top(page).getByText("Next on the list")).toBeVisible();
  await screenshot(page, "philosophy-book-want");
});

test("the screens fit a laptop and a tablet", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  await page.setViewportSize(laptop);
  for (const [path, name] of [["", "today"], ["/bookshelf", "bookshelf"], ["/ideas", "ideas"], [`/books/${(await bookNamed(db, "Enchiridion")).id}`, "book"]]) {
    await page.goto(`/philosophy${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await screenshot(page, `philosophy-${name}-laptop`);
  }
  await page.setViewportSize({ width: 800, height: 1000 });
  await page.goto("/philosophy");
  await expect(top(page)).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "philosophy-today-tablet");
});

test("a first visit: the four books in order, starting one and logging pages", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy", { sample: false });
  await page.goto("/philosophy/bookshelf");
  await expect(page.locator("main li .text-head")).toHaveText(["Apology", "Enchiridion", "Meditations", "Bhagavad Gita"]);
  await screenshot(page, "philosophy-bookshelf-first-visit");
  await page.goto("/philosophy");
  await expect(top(page).getByText("Start Plato’s Apology")).toBeVisible();
  await expect(page.getByText("Pick one idea and try it for 7 days.")).toBeVisible();
  await screenshot(page, "philosophy-first-visit");

  await page.getByRole("button", { name: "Start reading" }).click();
  await sheet(page).getByRole("button", { name: "Start", exact: true }).click();
  await expect(sheet(page).getByRole("alert")).toContainText("Total pages needs to be a whole number");
  await page.getByLabel("Total pages in your copy").fill("48");
  await page.getByLabel("Starting page").fill("49");
  await sheet(page).getByRole("button", { name: "Start", exact: true }).click();
  await expect(sheet(page).getByRole("alert")).toContainText("This book has 48 pages");
  await page.getByLabel("Starting page").fill("5");
  await page.getByLabel("Starting page").blur();
  await screenshot(page, "philosophy-start-book", { fullPage: false });
  await startApology(page, "48", "5");

  // Starting on page 5 is not reading, so today still asks.
  await expect(top(page).getByText("Read 10 pages, from page 5")).toBeVisible();
  await expect(page.getByText("Save the page you reached, and your week shows up here.")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Page 14 of 48", { exact: false })).toBeVisible();
  await expect(top(page).getByText("Pick one idea to live")).toBeVisible();
  await expect(page.getByText("10 pages in 7 days.", { exact: false })).toBeVisible();
  expect(await logsOf(db, "Apology")).toEqual([{ date: SAMPLE_DAY, from_page: 4, to_page: 14 }]);

  // The same day again changes that row, and Undo goes back.
  await page.getByRole("button", { name: "Log my page" }).click();
  await page.getByLabel("I’m on page").fill("20");
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Page 20 of 48", { exact: false })).toBeVisible();
  expect(await logsOf(db, "Apology")).toEqual([{ date: SAMPLE_DAY, from_page: 4, to_page: 20 }]);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Page 14 of 48", { exact: false })).toBeVisible();
});

test("starting a book can be taken back", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy", { sample: false });
  await page.goto("/philosophy?log=pages");
  await expect(sheet(page).getByRole("heading", { name: "Start Apology" })).toBeVisible();
  await expect(page).toHaveURL("/philosophy");
  await startApology(page, "48", "5");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(top(page).getByText("Start Plato’s Apology")).toBeVisible();
  expect(await logsOf(db, "Apology")).toEqual([]);
});

test("a wrong page, and going back", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  await page.goto("/philosophy?log=pages");
  const box = top(page).getByLabel("I’m on page");
  await expect(box).toBeFocused();
  await expect(page).toHaveURL("/philosophy");
  await box.fill("820");
  await box.press("Enter");
  await expect(top(page).getByRole("alert")).toHaveText("This book has 180 pages. Check the number.");
  await screenshot(page, "philosophy-wrong-page");

  const before = await logsOf(db, "Meditations");
  await box.fill("60");
  await box.press("Enter");
  await expect(page.getByText("Go back to page 60?")).toBeVisible();
  await screenshot(page, "philosophy-go-back");
  await page.getByRole("button", { name: "Keep page 72" }).click();
  await expect(box).toHaveValue("82");
  await box.fill("60");
  await box.press("Enter");
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(top(page).getByText("Read 10 pages, from page 61")).toBeVisible();
  // Earlier days are untouched. Today only marks the place, so the chart still shows a dash.
  expect(await logsOf(db, "Meditations")).toEqual([...before, { date: SAMPLE_DAY, from_page: 60, to_page: 60 }]);
  await expect(page.getByText(/today not logged yet/)).toBeAttached();

  await box.fill("75");
  await box.press("Enter");
  await expect(top(page).getByText("Write your one page")).toBeVisible();
  expect((await logsOf(db, "Meditations")).at(-1)).toEqual({ date: SAMPLE_DAY, from_page: 60, to_page: 75 });
  // The sheet shows the same messages under its own field.
  await page.goto("/philosophy?log=pages");
  await sheet(page).getByLabel("I’m on page").fill("820");
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet(page).getByText("This book has 180 pages. Check the number.")).toBeVisible();
  await screenshot(page, "philosophy-wrong-page-sheet", { fullPage: false });
});

test("a heavy week asks for 10 minutes", async ({ page }) => {
  await signInAs(page, "philosophy");
  await page.goto("/philosophy");
  await page.getByRole("button", { name: "Change", exact: true }).click();
  await sheet(page).getByRole("button", { name: "Heavy" }).click();
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(top(page).getByText("Read for 10 minutes, from page 73")).toBeVisible();
  await expect(page.getByText("Heavy week", { exact: true })).toBeVisible();
  await screenshot(page, "philosophy-heavy-week");
  await page.goto("/philosophy?log=pages");
  await sheet(page).getByLabel("I’m on page").fill("76");
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Page 76 of 180", { exact: false })).toBeVisible();
  await expect(top(page).getByText("Write your one page")).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
});

test("the last page finishes the book, undo opens it again, and the response never blocks the next book", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  ok(await db.from("book_responses").update({ finished_at: evening(-1) }).is("finished_at", null).select());
  await page.goto("/philosophy");
  await top(page).getByLabel("I’m on page").fill("180");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(top(page).getByText("You finished it")).toBeVisible();
  await expect(top(page).getByText("180 pages in 9 days.")).toBeVisible();
  expect(await bookNamed(db, "Meditations")).toMatchObject({ status: "finished", finished_on: SAMPLE_DAY });
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(top(page).getByText("Read 10 pages, from page 73")).toBeVisible();
  expect(await bookNamed(db, "Meditations")).toMatchObject({ status: "reading", finished_on: null });

  await top(page).getByLabel("I’m on page").fill("180");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("You finished Meditations.")).toBeVisible();
  await expect(page.getByText("You finished Meditations.")).toHaveCount(0, { timeout: 10_000 });
  await screenshot(page, "philosophy-finished");

  // The next book opens without a response.
  await page.getByRole("button", { name: "Next book" }).click();
  await page.getByLabel("Total pages in your copy").fill("200");
  await sheet(page).getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Page 0 of 200", { exact: false })).toBeVisible();
  await expect(top(page).getByText("You finished it")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next book" })).toHaveCount(0);

  await page.getByRole("link", { name: "Write one page" }).click();
  await expect(page.getByRole("heading", { name: "Your response" })).toBeVisible();
  await page.getByRole("button", { name: "Edit book" }).click();
  await page.getByRole("button", { name: "Not finished? Go back a page" }).click();
  await expect(top(page).getByText("Page 179 of 180")).toBeVisible();
  expect(await bookNamed(db, "Meditations")).toMatchObject({ status: "reading", finished_on: null });

  // Two open books have a row each, and the next action follows the one read last.
  await page.goto("/philosophy");
  await expect(page.getByRole("button", { name: "Log my page in Bhagavad Gita" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log my page in Meditations" })).toBeVisible();
  await screenshot(page, "philosophy-two-books");
  await page.getByRole("button", { name: "Log my page in Bhagavad Gita" }).click();
  await sheet(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Page 10 of 200", { exact: false })).toBeVisible();
  await setNow(page, evening(1));
  await page.goto("/philosophy");
  await expect(top(page).getByText("Read 10 pages, from page 11")).toBeVisible();
  await expect(top(page).getByText("Bhagavad Gita, about 20 min")).toBeVisible();
});

test("the response saves while typing, in one row", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  const { id } = await bookNamed(db, "Enchiridion");
  ok(await db.from("book_responses").delete().eq("book_id", id).select());
  await page.goto(`/philosophy/books/${id}`);
  await page.getByRole("button", { name: "Save response" }).click();
  await expect(page.getByText("Write at least one part first.")).toBeVisible();
  await page.getByLabel("1. The book’s main claim").fill("Judgments hurt us.");
  await page.getByLabel("2. Your argument, for or against").fill("I agree, mostly.");
  await page.getByLabel("3. The best reply to you").fill("Pain is real.");
  await expect(page.getByText("9 words so far. Saved as you type.")).toBeVisible();
  const rows = async () => ok(await db.from("book_responses").select("claim, argument, best_reply, finished_at").eq("book_id", id));
  await expect.poll(rows).toEqual([{ claim: "Judgments hurt us.", argument: "I agree, mostly.", best_reply: "Pain is real.", finished_at: null }]);
  await page.reload();
  await expect(page.getByLabel("3. The best reply to you")).toHaveValue("Pain is real.");
  await page.getByRole("button", { name: "Save response" }).click();
  await expect(top(page).getByText("Your one page is done")).toBeVisible();
  const saved = await rows();
  expect(saved).toHaveLength(1);
  expect(saved[0].finished_at).not.toBeNull();
  await screenshot(page, "philosophy-book-response-done");
  await page.goto("/philosophy/bookshelf");
  await expect(page.getByText("Response done")).toHaveCount(2);
});

test("a practice runs for a week and ends with a note", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  ok(await db.from("practices").delete().gte("start_date", "2000-01-01").select());
  ok(await db.from("book_responses").update({ finished_at: evening(-1) }).is("finished_at", null).select());
  const { id: bookId } = await bookNamed(db, "Meditations");
  const read = async (n: number) => void ok(await db.from("reading_logs").insert({ book_id: bookId, date: day(n), from_page: 72 + n * 10, to_page: 82 + n * 10 }).select());
  await read(0);
  await page.goto("/philosophy");
  await expect(top(page).getByText("Pick one idea to live")).toBeVisible();
  await expect(page.getByText("Pick one idea and try it for 7 days.")).toBeVisible();
  await screenshot(page, "philosophy-no-practice");
  await top(page).getByRole("link", { name: "Pick an idea" }).click();
  await page.getByRole("button", { name: "Live it for a week" }).first().click();
  await expect(page.getByText("Living it, day 1 of 7")).toBeVisible();

  for (let n = 0; n < 7; n++) {
    if (n) await read(n);
    await setNow(page, evening(n));
    await page.goto("/philosophy");
    await expect(page.getByText(`Day ${n + 1} of 7.`, { exact: false })).toBeVisible();
    await expect(top(page).getByText("Done for today")).toBeVisible();
    if (n === 0) {
      await page.getByRole("button", { name: "I did this today" }).click();
      await page.getByRole("button", { name: "Done today. Tap to undo" }).click();
      await expect(page.getByRole("button", { name: "I did this today" })).toBeVisible();
      await expect.poll(async () => ok(await db.from("practices").select("days_done").single()).days_done).toEqual([]);
    }
    if (n === 2 || n === 5) continue;
    await page.getByRole("button", { name: "I did this today" }).click();
    await expect.poll(async () => ok(await db.from("practices").select("days_done").single()).days_done).toContain(day(n));
    if (n === 0) {
      await expect(top(page).getByText("Tomorrow starts at page 83.")).toBeVisible();
      await screenshot(page, "philosophy-done");
    }
  }
  await read(7);
  await setNow(page, evening(7));
  await page.goto("/philosophy");
  await expect(top(page).getByText("How did it go?")).toBeVisible();
  await expect(top(page).getByText("You did it 5 of 7 days.", { exact: false })).toBeVisible();
  await screenshot(page, "philosophy-practice-over");
  await page.getByRole("button", { name: "Write a note" }).click();
  await page.getByLabel("Your note").fill("I paused before answering.");
  await screenshot(page, "philosophy-practice-note", { fullPage: false });
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(top(page).getByText("Pick one idea to live")).toBeVisible();
  const row = ok(await db.from("practices").select("reflection, closed_at").single());
  expect(row.reflection).toBe("I paused before answering.");
  expect(row.closed_at).not.toBeNull();
});

test("switching to another idea keeps one practice open", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  await page.goto("/philosophy/ideas");
  await expect(page.getByText("Living it, day 4 of 7")).toBeVisible();
  await page.getByRole("button", { name: "Live it for a week" }).first().click();
  await expect(sheet(page).getByText("Switch to this idea?")).toBeVisible();
  await screenshot(page, "philosophy-switch-practice", { fullPage: false });
  await sheet(page).getByRole("button", { name: "Switch" }).click();
  await expect(page.getByText("Living it, day 1 of 7")).toBeVisible();
  expect(ok(await db.from("practices").select("id").is("closed_at", null))).toHaveLength(1);
});

test("ideas: add, filter, edit and delete", async ({ page }) => {
  await signInAs(page, "philosophy", { sample: false });
  await page.goto("/philosophy/ideas");
  await expect(page.getByText("When a line stops you, save it here with what it means to you.")).toBeVisible();
  await screenshot(page, "philosophy-no-ideas");
  await page.goto("/philosophy/ideas?new=idea");
  await expect(sheet(page).getByRole("heading", { name: "New idea" })).toBeVisible();
  await sheet(page).getByRole("button", { name: "Save idea" }).click();
  await expect(sheet(page).getByRole("alert")).toContainText("Write the quote or what it means to you.");
  await screenshot(page, "philosophy-idea-form", { fullPage: false });
  await page.getByLabel("Quote").fill("“Know thyself.”");
  await page.getByLabel("Book", { exact: true }).selectOption({ label: "Apology" });
  await page.getByLabel("Page", { exact: true }).fill("3");
  await sheet(page).getByRole("button", { name: "Disagree" }).click();
  await sheet(page).getByRole("button", { name: "Save idea" }).click();
  await expect(page.getByText("“Know thyself.”")).toBeVisible();
  await expect(page.getByText("Apology, page 3")).toBeVisible();

  // Only a meaning is enough too.
  await page.getByRole("button", { name: "New idea" }).click();
  await page.getByLabel("What it means to you").fill("Be on time.");
  await page.getByLabel("Book", { exact: true }).selectOption({ label: "No book" });
  await sheet(page).getByRole("button", { name: "Save idea" }).click();
  await expect(page.getByText("2 saved")).toBeVisible();
  const chips = page.getByRole("group", { name: "Show ideas" });
  await chips.getByRole("button", { name: "Disagree" }).click();
  await expect(page.getByText("Be on time.")).toHaveCount(0);
  await expect(page.getByText("“Know thyself.”")).toBeVisible();
  await chips.getByRole("button", { name: "Unsure" }).click();
  await expect(page.getByText("No ideas here yet.")).toBeVisible();
  await chips.getByRole("button", { name: "By book" }).click();
  await expect(page.getByText("“Know thyself.”")).toBeVisible();
  await expect(page.getByText("Be on time.")).toHaveCount(0);
  await screenshot(page, "philosophy-ideas-by-book");

  await page.getByRole("button", { name: "Edit idea" }).click();
  await page.getByLabel("What it means to you").fill("Look inward first.");
  await sheet(page).getByRole("button", { name: "Save idea" }).click();
  await expect(page.getByText("Look inward first.")).toBeVisible();
  await page.getByRole("button", { name: "Edit idea" }).click();
  await sheet(page).getByRole("button", { name: "Delete" }).click();
  await sheet(page).getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByText("1 saved")).toBeVisible();
});

test("books: add, reorder, edit and remove", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy", { sample: false });
  await page.goto("/philosophy/bookshelf");
  await page.getByRole("button", { name: "Add a book" }).last().click();
  await page.getByLabel("Title").fill("The Republic");
  await page.getByLabel("Author").fill("Plato");
  await page.getByLabel("Link to an edition (optional)").fill("javascript:alert(1)");
  await sheet(page).getByRole("button", { name: "Add book" }).click();
  await expect(sheet(page).getByRole("alert")).toContainText("The link needs to start with http");
  await screenshot(page, "philosophy-add-book", { fullPage: false });
  await page.getByLabel("Link to an edition (optional)").fill("https://example.org/republic");
  await sheet(page).getByRole("button", { name: "Add book" }).click();
  const titles = page.locator("main li .text-head");
  await expect(titles).toHaveText(["Apology", "Enchiridion", "Meditations", "Bhagavad Gita", "The Republic"]);

  await page.getByRole("button", { name: "Change order" }).click();
  await screenshot(page, "philosophy-reorder", { fullPage: false });
  await page.getByRole("button", { name: "Move Enchiridion up" }).click();
  await expect(sheet(page).locator("li").first()).toContainText("Enchiridion");
  await page.getByRole("button", { name: "Move The Republic up" }).click();
  await expect(sheet(page).locator("li").nth(3)).toContainText("The Republic");
  await page.getByRole("button", { name: "Done" }).click();
  await page.reload();
  await expect(titles).toHaveText(["Enchiridion", "Apology", "Meditations", "The Republic", "Bhagavad Gita"]);

  await page.getByRole("link", { name: /The Republic/ }).click();
  await expect(page.getByRole("link", { name: /Open this edition/ })).toHaveAttribute("href", "https://example.org/republic");
  await page.getByRole("button", { name: "Edit book" }).click();
  await page.getByLabel("Title").fill("Republic");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Republic" })).toBeVisible();
  await page.getByRole("button", { name: "Edit book" }).click();
  await sheet(page).getByRole("button", { name: "Remove" }).click();
  await screenshot(page, "philosophy-remove-book", { fullPage: false });
  await sheet(page).getByRole("button", { name: "Remove it" }).click();
  await expect(page).toHaveURL("/philosophy/bookshelf");
  await expect(titles).toHaveCount(4);
  expect(ok(await db.from("books").select("id").eq("title", "Republic"))).toEqual([]);
});

test("a book cannot get fewer pages than were read", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  await page.goto(`/philosophy/books/${(await bookNamed(db, "Meditations")).id}`);
  await page.getByRole("button", { name: "Edit book" }).click();
  await page.getByLabel("Total pages in your copy").fill("50");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(sheet(page).getByRole("alert")).toContainText("You are on page 72");
  await page.getByLabel("Total pages in your copy").fill("200");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(top(page).getByText("Page 72 of 200")).toBeVisible();
});

test("the + button opens the page box and the idea form from another page", async ({ page }) => {
  await signInAs(page, "philosophy");
  for (const start of ["/assignments", "/philosophy"]) {
    await page.goto(start);
    await page.getByRole("button", { name: "Log something" }).click();
    await page.getByRole("link", { name: "Pages read" }).click();
    await expect(top(page).getByLabel("I’m on page")).toBeFocused();
  }
  await page.getByRole("button", { name: "Log something" }).click();
  await page.getByRole("link", { name: "Idea", exact: true }).click();
  await expect(sheet(page).getByRole("heading", { name: "New idea" })).toBeVisible();
  await expect(page.getByLabel("Page", { exact: true })).toHaveValue("72");
  await screenshot(page, "philosophy-new-idea", { fullPage: false });
});

test("a lost connection keeps what was typed", async ({ page }) => {
  await signInAs(page, "philosophy");
  await page.goto("/philosophy");
  await page.route("**/philosophy", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await top(page).getByLabel("I’m on page").fill("90");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(top(page).getByRole("alert")).toContainText("Could not reach the app");
  await expect(top(page).getByLabel("I’m on page")).toHaveValue("90");
  await screenshot(page, "philosophy-error");
});

test("long names and large numbers fit", async ({ page }) => {
  const { db } = await signInAs(page, "philosophy");
  const long = "An Enquiry Concerning Human Understanding and Other Unabridged Essays";
  await change(db, "Meditations", { title: long, author: "Someone With A Remarkably Long Double-Barrelled Surname", total_pages: 12345 });
  await change(db, "Enchiridion", { title: "Donaudampfschifffahrtsgesellschaftskapitän und andere Geschichten", author: "Wolfeschlegelsteinhausenbergerdorff" });
  await change(db, "Bhagavad Gita", { title: long, author: "Someone Else With A Long Name" });
  ok(await db.from("reading_logs").update({ from_page: 62, to_page: 11072 }).eq("date", day(-1)).select());
  ok(await db.from("idea_cards").update({ quote: "Honorificabilitudinitatibus".repeat(3), why: "because ".repeat(40) }).eq("page", 6).select());
  for (const size of [{ width: 390, height: 844 }, laptop]) {
    await page.setViewportSize(size);
    const end = size === laptop ? "-laptop" : "";
    for (const [path, name] of [["", "today"], ["/bookshelf", "bookshelf"], ["/ideas", "ideas"], [`/books/${(await bookNamed(db, "Donaudampfschifffahrtsgesellschaftskapitän und andere Geschichten")).id}`, "book"]]) {
      await page.goto(`/philosophy${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSidewaysScroll(page);
      await screenshot(page, `philosophy-long-${name}${end}`);
    }
  }
});

test("another person's book is not found", async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage();
  const { db } = await signInAs(other, "philosophy");
  const { id } = await bookNamed(db, "Meditations");
  await signInAs(page, "philosophy", { sample: false });
  for (const path of [id, "not-an-id"]) {
    await page.goto(`/philosophy/books/${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Page 72 of 180")).toHaveCount(0);
  }
  await other.context().close();
});

test("loading shows card shapes in place", async ({ page, browser }) => {
  await signInAs(page, "philosophy", { sample: false });
  // Without scripts the page keeps showing its loading shapes.
  const context = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const still = await context.newPage();
  await still.goto("/philosophy");
  await expect(still.locator(".animate-pulse").first()).toBeVisible();
  await still.screenshot({ path: "docs/screenshots/philosophy-loading.png", animations: "disabled" });
  await context.close();
});
