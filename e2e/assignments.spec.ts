import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, instantAt } from "../src/lib/dates";
import type { Database } from "../src/lib/db/types";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot as takePicture, setNow, signInAs } from "./test-user";

type Db = SupabaseClient<Database>;
const at = (time: string, offset = 0) => instantAt(addDays(SAMPLE_DAY, offset), time).toISOString();
/** A full-page picture with the screen made as tall as the page, so the fixed bar sits at the end as in the mockups. */
async function screenshot(page: Page, name: string, { fullPage = true } = {}) {
  const size = page.viewportSize()!;
  if (fullPage) await page.setViewportSize({ width: size.width, height: Math.max(size.height, await page.evaluate(() => document.documentElement.scrollHeight)) });
  await takePicture(page, name, { fullPage });
  await page.setViewportSize(size);
}
const day = (n: number) => addDays(SAMPLE_DAY, n);
/** Less than 6 hours after the sample's last check, so Canvas is not checked by itself. */
const afternoon = at("14:00");

function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
type S = [title: string, minutes: number, planned: number | null, more?: { done?: boolean; moved?: boolean }];
/** An account with only this work, already checked with Canvas today. */
async function setUp(db: Db, work: { title: string; course?: string; due: number; steps: S[]; done?: boolean }[]) {
  for (const { title, course = "History", due, steps, done } of work) {
    const { id } = ok(await db.from("assignments").insert({ title, course, due_date: day(due), feed_uid: `test-${title}`, done_at: done ? at("09:00") : null }).select("id").single());
    ok(await db.from("assignment_steps").insert(steps.map(([name, minutes, planned, more], position) => ({
      assignment_id: id, title: name, minutes, position, planned_date: planned === null ? null : day(planned),
      moved_by_hand: more?.moved ?? false, done_at: more?.done ? at("09:00") : null,
    }))).select());
  }
  await settings(db, { last_synced_at: at("08:10"), last_spread_on: SAMPLE_DAY });
}
const settings = async (db: Db, change: Database["public"]["Tables"]["study_settings"]["Update"]) =>
  void ok(await db.from("study_settings").update(change).gte("daily_cap_minutes", 0).select());
const stepsOf = async (db: Db, title: string) =>
  ok(await db.from("assignments").select("id, done_at, ask_again_on, assignment_steps(*)").eq("title", title).single());
const card = (page: Page, heading: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: heading, exact: true }) });
/** The empty first visit, with the automatic check already behind it. */
async function emptyAccount(page: Page, name: string, now = afternoon) {
  const user = await signInAs(page, name, { sample: false, now });
  await settings(user.db, { last_synced_at: at("08:10"), last_spread_on: SAMPLE_DAY });
  return user;
}

test("main page and one assignment match the mockups", async ({ page }) => {
  const { db } = await signInAs(page, "classes", { now: afternoon });
  await page.goto("/assignments");
  await expect(page.getByText("Canvas checked at 8:10 AM")).toBeVisible();
  await expect(page.getByText("1h 30m")).toBeVisible();
  await expect(page.getByText("25 of 115 min done")).toBeVisible();
  await expect(page.getByText("Monday is the fullest, 140 of 150 minutes.")).toBeVisible();
  await expect(page.getByText("Was due Wednesday. Canvas does not tell this app.")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "assignments-main");

  await page.getByRole("button", { name: "Tuesday, 40 min" }).click();
  await expect(page.getByRole("list", { name: "Steps on Tuesday" }).getByText("Finish the problems")).toBeVisible();
  await page.getByRole("button", { name: "Economics", exact: true }).click();
  await expect(card(page, "All assignments").getByRole("link")).toHaveCount(2);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: /^Finished/ }).click();
  await expect(page.getByRole("list", { name: "Finished assignments" }).getByRole("link")).toHaveCount(12);
  await screenshot(page, "assignments-finished-list");

  await page.setViewportSize(laptop);
  await page.goto("/assignments");
  await expect(page.getByText("1h 30m")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "assignments-laptop");
  await page.setViewportSize({ width: 800, height: 1000 });
  await expectNoSidewaysScroll(page);
  await screenshot(page, "assignments-tablet");
  await page.setViewportSize({ width: 390, height: 844 });

  const quiz = await stepsOf(db, "Math quiz");
  ok(await db.from("assignment_steps").update({ moved_by_hand: true }).eq("assignment_id", quiz.id).eq("title", "Take the quiz").select());
  ok(await db.from("assignments").update({ description: "Covers chapter 4. You have one attempt and 30 minutes once you start." }).eq("id", quiz.id).select());
  await card(page, "All assignments").getByRole("link", { name: /Math quiz/ }).click();
  await expect(page.getByText("Math, due Saturday, Feb 13")).toBeVisible();
  await expect(page.getByText("Two steps, today and tomorrow")).toBeVisible();
  await expect(page.getByText("Tomorrow, moved by you")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Canvas" })).toHaveAttribute("href", "https://canvas.example.test/assignment");
  await expectNoSidewaysScroll(page);
  await screenshot(page, "assignments-detail");
  await page.getByRole("button", { name: "Edit step: Take the quiz" }).click();
  await expect(page.getByRole("dialog", { name: "Edit step" })).toBeVisible();
  await screenshot(page, "assignments-edit-step", { fullPage: false });
  await page.keyboard.press("Escape");
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "assignments-detail-laptop");
});

test("checking Canvas twice makes no duplicates and keeps ticks, steps and estimates", async ({ page }) => {
  const { db } = await signInAs(page, "classes", { sample: false, now: afternoon });
  await page.goto("/assignments");
  // The first visit checks by itself.
  await expect(card(page, "All assignments")).toBeVisible();
  await expect(page.getByText("Canvas checked at 2 PM")).toBeVisible();
  await expect(card(page, "Did you turn this in?").getByText("Homework 6: Markets")).toBeVisible();
  await expect(page.getByText("Study group")).toHaveCount(0);
  await screenshot(page, "assignments-first-check");
  const read = async () => ok(await db.from("assignments").select("id, feed_uid, title, due_date, assignment_steps(id, title, minutes, position, done_at)").order("feed_uid"));
  const first = await read();
  expect(first.map((a) => a.feed_uid)).toEqual([9001, 9002, 9003, 9004, 9005].map((n) => `event-assignment-${n}`));
  expect(first.every((a) => a.assignment_steps.length === 2)).toBe(true);

  // Change things here and pretend Canvas had other values before.
  await page.getByRole("checkbox").first().click();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  const quiz = first[1];
  ok(await db.from("assignment_steps").update({ minutes: 77, title: "My own step" }).eq("id", quiz.assignment_steps[0].id).select());
  ok(await db.from("assignments").update({ title: "Old title", due_date: day(20) }).eq("id", quiz.id).select());
  ok(await db.from("assignments").insert({ title: "Gone from the feed", due_date: day(3), feed_uid: "event-assignment-1" }).select());
  await expect.poll(async () => (await read()).flatMap((a) => a.assignment_steps).filter((s) => s.done_at).length).toBe(1);
  const before = await read();

  await page.getByRole("button", { name: "Check Canvas now" }).click();
  await expect(page.getByText("Canvas checked: 1 changed.")).toBeVisible();
  const after = await read();
  const sorted = (rows: typeof after) => rows.flatMap((a) => a.assignment_steps).sort((a, b) => a.id.localeCompare(b.id));
  expect(after).toHaveLength(6);
  expect(sorted(after)).toEqual(sorted(before));
  expect(after.find((a) => a.id === quiz.id)).toMatchObject({ title: "Chapter 5 Quiz", due_date: "2027-02-17" });

  await page.getByRole("button", { name: "Check Canvas now" }).click();
  await expect(page.getByText("Canvas checked. Nothing new.")).toBeVisible();
  expect(await read()).toEqual(after);

  await page.getByRole("link", { name: /Discussion: A turning point/ }).click();
  await expect(page.getByText("Read the prompt & reply to two people.")).toBeVisible();
});

test("ticking, undoing, and doing one from tomorrow", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes");
  await setUp(db, [
    { title: "Reading", due: 0, steps: [["Read it", 60, 0], ["Take notes", 60, 0]] },
    { title: "Essay", due: 5, steps: [["Outline", 90, 1], ["Draft", 60, 1]] },
  ]);
  await page.goto("/assignments");
  await expect(page.getByText("2h", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Done: Read it" }).click();
  await expect(page.getByText("60 of 120 min done")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Read it" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Read it" }).click();
  await expect(page.getByText("0 of 120 min done")).toBeVisible();
  await page.getByRole("checkbox", { name: "Read it" }).click();
  await expect(page.getByText("60 of 120 min done")).toBeVisible();
  await page.getByRole("checkbox", { name: "Take notes" }).click();
  await expect(page.getByText("Done for today")).toBeVisible();
  await expect(page.getByText("120 minutes finished. Tomorrow has 150.")).toBeVisible();
  await screenshot(page, "assignments-done-today");

  await page.getByRole("button", { name: "Do one from tomorrow" }).click();
  await expect(page.getByText("120 of 210 min done")).toBeVisible();
  const essay = await stepsOf(db, "Essay");
  expect(essay.assignment_steps.find((s) => s.title === "Outline")).toMatchObject({ planned_date: SAMPLE_DAY, moved_by_hand: true });
  await expect(page.getByText("Today is the fullest, 210 of 150 minutes.")).toBeVisible();
  await screenshot(page, "assignments-over-limit");
});

test("work that does not fit is named, and shortening or moving a step solves it", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes");
  await setUp(db, [
    { title: "Biology lab report", course: "Biology", due: 1, steps: [["Results", 150, 0], ["Discussion", 150, 1]] },
    { title: "History essay", due: 1, steps: [["Edit and submit", 40, null]] },
  ]);
  await page.goto("/assignments");
  await expect(page.getByRole("heading", { name: "40 minutes don’t fit" })).toBeVisible();
  await expect(page.getByText("History essay is due tomorrow and every day before it is full.")).toBeVisible();
  await expect(page.getByText("Doesn’t fit: Edit and submit, 40 min.")).toBeVisible();
  await screenshot(page, "assignments-does-not-fit");

  await page.getByRole("link", { name: "Move a step of History essay" }).click();
  await expect(page).toHaveURL(/#steps$/);
  await expect(page.getByText("Doesn’t fit yet")).toBeVisible();
  await page.getByRole("button", { name: "Edit step: Edit and submit" }).click();
  await page.getByLabel("Day").fill(day(1));
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Tomorrow, moved by you")).toBeVisible();
  await page.getByRole("link", { name: "Back to assignments" }).click();
  // The moved step keeps its day, so now the lab report is short of room. Shortening it makes everything fit.
  await expect(page.getByText("Doesn’t fit: Discussion, 150 min.")).toBeVisible();
  await page.getByRole("link", { name: "Shorten a step of Biology lab report" }).click();
  await page.getByRole("button", { name: "Edit step: Discussion" }).click();
  await page.getByLabel("Minutes").fill("110");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Doesn’t fit yet")).toHaveCount(0);
  await page.getByRole("link", { name: "Back to assignments" }).click();
  await expect(page.getByRole("button", { name: "Saturday, 150 min" })).toBeVisible();
  await expect(page.getByText("don’t fit")).toHaveCount(0);

  // A step longer than a whole day.
  const essay = await stepsOf(db, "History essay");
  await page.goto(`/assignments/${essay.id}`);
  await page.getByRole("button", { name: "Edit step: Edit and submit" }).click();
  await page.getByLabel("Minutes").fill("200");
  await page.getByLabel("Day").fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Doesn’t fit yet")).toBeVisible();
  await page.getByRole("link", { name: "Back to assignments" }).click();
  await expect(page.getByText("takes longer than your daily limit of 150 minutes")).toBeVisible();
});

test("the turn-in question, finishing and undoing", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes");
  await setUp(db, [
    { title: "Older", due: -3, steps: [["Start it", 25, 0, { done: true }], ["Finish it", 35, 0]] },
    { title: "Newer", due: -1, steps: [["Write", 30, 0]] },
    { title: "Reading", due: 3, steps: [["Read", 20, 0]] },
  ]);
  await page.goto("/assignments");
  const question = card(page, "Did you turn this in?");
  await expect(question.getByText("1 of 2")).toBeVisible();
  await screenshot(page, "assignments-turn-in");
  await question.getByRole("button", { name: "Yes, it’s in" }).click();
  await expect(question.getByText("Newer")).toBeVisible();
  let older = await stepsOf(db, "Older");
  expect(older.done_at).not.toBeNull();
  expect(older.assignment_steps.map((s) => [s.title, s.done_at !== null, s.done_with_assignment]).sort()).toEqual([["Finish it", true, true], ["Start it", true, false]]);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(question.getByText("Older")).toBeVisible();
  older = await stepsOf(db, "Older");
  expect(older.done_at).toBeNull();
  expect(older.assignment_steps.map((s) => [s.title, s.done_at !== null, s.done_with_assignment]).sort()).toEqual([["Finish it", false, false], ["Start it", true, false]]);

  await question.getByRole("button", { name: "Not yet" }).click();
  await expect(question.getByText("Newer")).toBeVisible();
  await question.getByRole("button", { name: "Not yet" }).click();
  await expect(question).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Finish it" })).toBeVisible();
  await expect(card(page, "All assignments").getByRole("link", { name: /Older/ })).toBeVisible();
  await setNow(page, at("09:00", 1));
  await page.reload();
  await expect(question.getByText("1 of 2")).toBeVisible();

  // Every step ticked asks on the assignment's own page, and does not finish it by itself.
  await page.goto(`/assignments/${(await stepsOf(db, "Reading")).id}`);
  await page.getByRole("checkbox", { name: "Read" }).click();
  await expect(page.getByText("Turned in?")).toBeVisible();
  expect((await stepsOf(db, "Reading")).done_at).toBeNull();
  await screenshot(page, "assignments-detail-ask");
  await page.getByRole("button", { name: "Yes, it’s in" }).click();
  await expect(page.getByRole("heading", { name: "Finished" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Read" })).toBeDisabled();
  await expect(page.getByText("Marked finished.")).toHaveCount(0, { timeout: 15_000 });
  await screenshot(page, "assignments-detail-finished");
  await page.getByRole("button", { name: "Undo, it’s not finished" }).click();
  await expect(page.getByText("Turned in?")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Read" })).toBeChecked();
});

test("adding by hand, and adding, editing and deleting steps", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes");
  await page.goto("/assignments");
  await expect(page.getByRole("heading", { name: "No classwork yet" })).toBeVisible();
  await screenshot(page, "assignments-empty");
  await page.getByRole("button", { name: "Add one by hand" }).click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("Title cannot be empty.")).toBeVisible();
  await screenshot(page, "assignments-add-error", { fullPage: false });
  await page.getByLabel("Title").fill("Spanish homework 2");
  await page.getByLabel("Course").fill("Spanish");
  await page.getByLabel("Due date").fill(day(4));
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "First few questions" })).toBeVisible();

  await page.getByRole("link", { name: /Spanish homework 2/ }).click();
  await expect(page.getByText("Spanish, due Tuesday, Feb 16")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Canvas" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add a step" }).click();
  await page.getByLabel("What to do").fill("Check the answers");
  await page.getByLabel("Minutes").fill("0");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText("Minutes needs to be a whole number from 1 to 1440.");
  await page.getByLabel("Minutes").fill("15");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(3);

  await page.getByRole("button", { name: "Edit step: Finish the questions" }).click();
  await page.getByLabel("What to do").fill("Finish questions 5 to 9");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("checkbox", { name: "Finish questions 5 to 9" })).toBeVisible();
  expect((await stepsOf(db, "Spanish homework 2")).assignment_steps.some((s) => s.moved_by_hand)).toBe(false);

  await page.getByRole("button", { name: "Edit step: First few questions" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(3);
  await expect(page.getByRole("checkbox").first()).toHaveAccessibleName("First few questions");

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Title").fill("Spanish homework 3");
  await screenshot(page, "assignments-edit-by-hand", { fullPage: false });
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Spanish homework 3" })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(page).toHaveURL("/assignments");
  await expect(page.getByRole("heading", { name: "No classwork yet" })).toBeVisible();
});

test("study settings spread the steps again", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes");
  await setUp(db, [{ title: "Essay", due: 6, steps: [["Outline", 60, 0], ["Draft", 60, 0]] }]);
  await page.goto("/assignments");
  await page.getByRole("button", { name: "Change study settings" }).click();
  await screenshot(page, "assignments-settings", { fullPage: false });
  await page.getByLabel("Stop time").fill("09:00");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Pick a stop time from 12 PM to 11:59 PM.")).toBeVisible();
  await page.getByLabel("Stop time").fill("21:30");
  await page.getByLabel("Most minutes a day").fill("90");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Finish by 9:30 PM")).toBeVisible();
  await expect(page.getByText("Dashed line is your 90 min limit")).toBeVisible();
  const { assignment_steps: steps } = await stepsOf(db, "Essay");
  expect(steps.sort((a, b) => a.position - b.position).map((s) => s.planned_date)).toEqual([day(0), day(1)]);
});

test("nothing today, past the stop time, Canvas unreachable and an empty course", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes");
  await setUp(db, [
    { title: "Economics homework 5", course: "Economics", due: 5, steps: [["Start the questions", 25, 3], ["Finish the questions", 35, 3]] },
    { title: "History reading", due: -9, done: true, steps: [["Read", 25, -10, { done: true }]] },
  ]);
  await settings(db, { last_synced_at: at("21:40", -1), last_sync_failed_at: at("13:59") });
  await page.goto("/assignments");
  await expect(page.getByText("Next step is Monday: start the questions, 25 min.")).toBeVisible();
  await expect(page.getByText("Showing what was saved yesterday at 9:40 PM. Your steps are safe.")).toBeVisible();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.getByText("Nothing due for History in the next year.")).toBeVisible();
  await screenshot(page, "assignments-canvas-unreachable");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Couldn’t reach Canvas")).toHaveCount(0);
  await expect(page.getByText("Canvas checked at 2 PM")).toBeVisible();
});

test("past the stop time the steps left move to the days ahead", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes", at("22:30"));
  await setUp(db, [
    { title: "Economics homework 5", course: "Economics", due: 5, steps: [["Start the questions", 25, 0], ["Finish the questions", 35, 0]] },
  ]);
  await settings(db, { last_synced_at: at("20:00") });
  await page.goto("/assignments");
  await expect(page.getByText("Two steps moved to the days ahead. Everything still fits.")).toBeVisible();
  await screenshot(page, "assignments-past-stop-time");
  await page.reload();
  await expect(page.getByText("Two steps moved to the days ahead. Everything still fits.")).toBeVisible();
});

test("the first visit of a new day spreads missed steps again", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes");
  await setUp(db, [{ title: "Essay", due: 6, steps: [["One", 90, 0], ["Two", 90, 0, { moved: true }], ["Three", 90, 1]] }]);
  await setNow(page, at("09:00", 1));
  await settings(db, { last_synced_at: at("08:00", 1) });
  await page.goto("/assignments");
  await expect(page.getByRole("checkbox", { name: "One" })).toBeVisible();
  const { assignment_steps: steps } = await stepsOf(db, "Essay");
  expect(steps.sort((a, b) => a.position - b.position).map((s) => [s.planned_date, s.moved_by_hand])).toEqual([[day(1), false], [day(2), false], [day(3), false]]);
});

test("long names and large numbers stay inside the screen", async ({ page }) => {
  const { db } = await emptyAccount(page, "classes");
  const long = "Comprehensive interdisciplinary research portfolio and annotated bibliography, final version with peer review";
  const word = "Supercalifragilisticexpialidocious".repeat(2);
  await setUp(db, [
    { title: long, course: "Introduction to Comparative International Political Economy", due: 1, steps: [[`Write ${word}`, 1200, 0], [long, 1440, null]] },
    { title: word, course: word, due: 2, steps: Array.from({ length: 12 }, (_, i): S => [`Part ${i + 1}`, 20, 1]) },
    { title: `Late ${long}`, due: -2, steps: [["Finish it", 35, 1]] },
    { title: "Far away", due: 40, steps: [["Start it", 25, 2]] },
  ]);
  await settings(db, { daily_cap_minutes: 1200 });
  await page.goto("/assignments");
  await expect(page.getByText("20h", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Show later ones/ }).click();
  await expect(page.getByRole("link", { name: /Far away/ })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "assignments-long-names");
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "assignments-long-names-laptop");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/assignments/${(await stepsOf(db, long)).id}`);
  await expect(page.getByText("44h", { exact: true })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "assignments-detail-long");
});

test("one account cannot open another's assignment, and a wrong address says so", async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage();
  const { db } = await signInAs(other, "classes");
  const { id } = await stepsOf(db, "Math quiz");
  await signInAs(page, "classes", { sample: false });
  for (const path of [id, "not-an-id"]) {
    await page.goto(`/assignments/${path}`);
    await expect(page.getByText("Math quiz")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await other.context().close();
});

test("loading shows card shapes in place", async ({ page, browser }) => {
  await emptyAccount(page, "classes");
  // Without scripts the page keeps showing its loading shapes.
  const context = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const still = await context.newPage();
  await still.goto("/assignments");
  await expect(still.locator(".animate-pulse").first()).toBeVisible();
  await still.screenshot({ path: "docs/screenshots/assignments-loading.png", animations: "disabled" });
  await context.close();
});
