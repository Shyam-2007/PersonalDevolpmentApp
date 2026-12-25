import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { addDays } from "../src/lib/dates";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot, setNow, signInAs } from "./test-user";

const day = (n: number) => addDays(SAMPLE_DAY, n);
function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
const card = (page: Page, heading: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: heading, exact: true }) });

test("the five tabs and the review match the mockups", async ({ page }) => {
  const { db } = await signInAs(page, "honors");
  const shot = async (path: string, text: string, name: string) => {
    await page.goto(path);
    await expect(page.getByText(text).first()).toBeVisible();
    await expectNoSidewaysScroll(page);
    await screenshot(page, name);
  };
  await shot("/honors", "Write Monday’s meeting agenda", "honors-overview");
  await expect(card(page, "This term").getByRole("button", { name: /Reach more people/ })).toContainText("42 of 120 people");
  await expect(card(page, "Next event")).toContainText("Friday, Mar 5, in 21 days");
  await expect(card(page, "Next event")).toContainText("Secretary, due today");
  await expect(card(page, "Next meeting")).toContainText("No agenda yet. 2 open items from last time.");
  await shot("/honors/events", "In 21 days", "honors-events");
  await expect(page.getByRole("button", { name: "Add an event" })).toHaveCount(1);
  await expect(card(page, "Budget")).toContainText("$255");
  await shot("/honors/meetings", "Still open from Feb 1", "honors-meetings");
  await shot("/honors/board", "Hand “Update the member list” to the Secretary?", "honors-board");
  await expect(page.getByText("16 open tasks", { exact: true })).toBeVisible();
  await expect(page.getByText("You hold 6 of 16 open tasks")).toBeVisible();
  await shot("/honors/handover", "3 notes", "honors-handover");

  const reviews = ok(await db.from("club_reviews").select("id"));
  ok(await db.from("club_reviews").update({ moved: "Two class visits done.\n\n[Goal numbers that day: Reach more people 28; Remove barriers to joining 1]" }).eq("id", reviews[0].id).select());
  await shot("/honors/review", "42 of 120, up 14", "honors-weekly-review");
  await expect(page.getByText("2 of 5, up 1")).toBeVisible();

  await page.setViewportSize(laptop);
  await shot("/honors", "Write Monday’s meeting agenda", "honors-overview-laptop");
  await shot("/honors/board", "16 open tasks", "honors-board-laptop");
  await shot("/honors/events", "In 21 days", "honors-events-laptop");
  await shot("/honors/meetings", "Still open from Feb 1", "honors-meetings-laptop");
  await shot("/honors/handover", "3 notes", "honors-handover-laptop");
  await shot("/honors/review", "Tasks finished", "honors-weekly-review-laptop");
  await page.setViewportSize({ width: 800, height: 1000 });
  await shot("/honors", "Write Monday’s meeting agenda", "honors-overview-tablet");
});

test("a new event creates its dated checklist, also at short notice", async ({ page }) => {
  const { db } = await signInAs(page, "honors", { sample: false });
  ok(await db.from("club_people").update({ active: false }).eq("role", "treasurer").select());
  await page.goto("/honors/events");
  await expect(page.getByText("Add an event and its checklist is made for you")).toBeVisible();
  await screenshot(page, "honors-no-events");
  await page.getByRole("button", { name: "Add an event" }).last().click();
  const form = page.getByRole("dialog", { name: "New event" });
  await form.getByLabel("Name").fill("Scholarship workshop");
  await form.getByLabel("Date").fill("2027-04-16");
  await form.getByLabel(/Budget/).fill("150");
  await expect(form.getByText("Ten checklist tasks are added, from Mar 19 to Apr 18.")).toBeVisible();
  await screenshot(page, "honors-new-event", { fullPage: false });
  await form.getByLabel("Date").fill(day(-1));
  await form.getByRole("button", { name: "Create event" }).click();
  await expect(form.getByRole("alert")).toHaveText("Pick today or a later day.");
  await form.getByLabel("Date").fill(day(10));
  await form.getByRole("button", { name: "Create event" }).click();
  await expect(form).toBeHidden();

  await expect(page.getByText("In 10 days")).toBeVisible();
  await expect(page.getByText("0 of 10 tasks done")).toBeVisible();
  const rows = ok(await db.from("club_tasks").select("title, due_date, owner_kind").order("position"));
  expect(rows.map((t) => t.due_date)).toEqual([0, 0, 1, 2, 3, 8, 8, 10, 12, 12].map(day));
  expect(rows.filter((t) => t.owner_kind === "unassigned").map((t) => t.title)).toEqual(["Set the budget", "Record spending"]);

  // Moving the event moves its open tasks.
  await page.getByRole("checkbox", { name: "Set the goal and pick who runs it" }).click();
  await expect(page.getByText("1 of 10 tasks done")).toBeVisible();
  await page.getByRole("button", { name: "Edit event" }).click();
  const edit = page.getByRole("dialog", { name: "Edit event" });
  await edit.getByLabel("Date").fill(day(17));
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("In 17 days")).toBeVisible();
  const moved = ok(await db.from("club_tasks").select("due_date").order("position"));
  expect(moved.map((t) => t.due_date)).toEqual([0, 7, 8, 9, 10, 15, 15, 17, 19, 19].map(day));

  await page.getByRole("button", { name: "Add spending" }).click();
  await page.getByLabel("Amount in dollars").fill("30.50");
  await screenshot(page, "honors-add-spending", { fullPage: false });
  await page.getByRole("dialog").getByRole("button", { name: "Add", exact: true }).click();
  await expect(card(page, "Budget")).toContainText("$119.50");
  await expect(card(page, "Budget")).toContainText("$30.50 spent");
});

test("a meeting action item needs who and when, then shows on the board and carries over", async ({ page }) => {
  const { db } = await signInAs(page, "honors");
  await page.goto("/honors/meetings");
  await page.getByLabel("New action item").fill("Compare two rooms");
  await page.getByRole("button", { name: "Add action item" }).click();
  const form = page.getByRole("dialog", { name: "New action item" });
  await expect(form.getByLabel("Task")).toHaveValue("Compare two rooms");
  await form.getByRole("button", { name: "Save task" }).click();
  await expect(form.getByRole("alert")).toHaveText("Pick who does it.");
  await form.getByRole("button", { name: "Secretary", exact: true }).click();
  await form.getByRole("button", { name: "Save task" }).click();
  await expect(form.getByRole("alert")).toHaveText("Pick when it is due.");
  await screenshot(page, "honors-action-item-error", { fullPage: false });
  expect(ok(await db.from("club_tasks").select("id").eq("title", "Compare two rooms"))).toHaveLength(0);
  await form.getByLabel("Due").fill(day(6));
  await form.getByRole("button", { name: "Save task" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByLabel("New action item")).toHaveValue("");
  // In the last meeting, and carried over to the next one.
  await expect(page.getByRole("checkbox", { name: "Compare two rooms" })).toHaveCount(2);

  await page.getByRole("link", { name: "Board" }).click();
  await expect(page.getByText("17 open tasks", { exact: true })).toBeVisible();
  await expect(card(page, "Secretary").getByRole("checkbox", { name: "Compare two rooms" })).toBeVisible();
  // One list behind every view: ticking it here ticks it there.
  await card(page, "Secretary").getByRole("checkbox", { name: "Compare two rooms" }).click();
  await expect(page.getByText("16 open tasks", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Meetings" }).click();
  await expect(page.getByRole("checkbox", { name: "Compare two rooms" })).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Compare two rooms" })).toBeChecked();

  await page.getByLabel("Agenda").fill("Rooms\nPoster");
  await page.getByRole("button", { name: "Save agenda" }).click();
  await expect(page.getByText("Agenda saved.")).toBeVisible();
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(page.getByText("Agenda is ready. 2 open items from last time.")).toBeVisible();
  await expect(card(page, "Next")).toContainText("Email the director about meeting times");

  // On the day of the meeting there are boxes for notes and new items.
  await setNow(page, "2027-02-15T20:00:00Z");
  await page.goto("/honors/meetings");
  await expect(card(page, "Monday, Feb 15").getByLabel("Notes")).toBeVisible();
  await card(page, "Monday, Feb 15").getByLabel("New action item").scrollIntoViewIfNeeded();
  await screenshot(page, "honors-meeting-today");
});

test("hand-over hint: Not now waits a week, handing over moves the task", async ({ page }) => {
  const { db } = await signInAs(page, "honors");
  await page.goto("/honors/board");
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByText("You hold 6 of 16 open tasks")).toBeHidden();
  const kept = ok(await db.from("club_tasks").select("title, keep_until").not("keep_until", "is", null));
  expect(kept).toEqual([{ title: "Update the member list", keep_until: day(7) }]);

  await setNow(page, "2027-02-13T20:00:00Z");
  await page.goto("/honors/board");
  await expect(page.getByText("Hand “Order name tags” to the Vice President?")).toBeVisible();
  await page.getByRole("button", { name: "Hand it over" }).click();
  await expect(card(page, "Vice President").getByRole("checkbox", { name: "Order name tags" })).toBeVisible();
  await expect(page.getByText(/^You hold/)).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card(page, "You").getByRole("checkbox", { name: "Order name tags" })).toBeVisible();
});

test("task form from the + button: assistants, delete and closing", async ({ page }) => {
  const { db } = await signInAs(page, "honors");
  await page.goto("/honors/board");
  await page.getByRole("button", { name: "Log something" }).click();
  await page.getByRole("link", { name: "Club task" }).click();
  const form = page.getByRole("dialog", { name: "New task" });
  await form.getByLabel("Task").fill("Order name tags");
  await form.getByLabel("Due").fill("2027-02-22");
  await form.getByLabel("Part of").selectOption({ label: "Community night, Mar 5" });
  await screenshot(page, "honors-new-task", { fullPage: false });
  await form.getByRole("button", { name: "Assistants" }).click();
  await expect(form.getByRole("group", { name: "Assistants" }).getByRole("button")).toHaveText(["Secondary secretary", "Secondary treasurer", "PR assistant 1", "PR assistant 2"]);
  await form.getByRole("button", { name: "PR assistant 2" }).click();
  await screenshot(page, "honors-new-task-assistants", { fullPage: false });
  await form.getByRole("button", { name: "Save task" }).click();
  await expect(form).toBeHidden();
  await expect(page).toHaveURL("/honors/board");
  await expect(card(page, "PR manager").getByText("PR assistant, Community night")).toHaveCount(2);

  await card(page, "PR manager").getByRole("button", { name: "Edit task: Order name tags" }).click();
  const edit = page.getByRole("dialog", { name: "Edit task" });
  await edit.getByLabel("Task").fill("Something else");
  await page.keyboard.press("Escape");
  await expect(edit.getByText("Throw away what you typed?")).toBeVisible();
  await edit.getByRole("button", { name: "Keep editing" }).click();
  await edit.getByRole("button", { name: "Delete" }).click();
  await edit.getByRole("button", { name: "Delete it" }).click();
  await expect(edit).toBeHidden();
  expect(ok(await db.from("club_tasks").select("id").eq("title", "Order name tags"))).toHaveLength(1);

  await page.getByRole("button", { name: "Assign: Find a photographer" }).click();
  await edit.getByRole("button", { name: "PR manager" }).click();
  await edit.getByRole("button", { name: "Save task" }).click();
  await expect(card(page, "PR manager").getByRole("checkbox", { name: "Find a photographer" })).toBeVisible();
  await expect(card(page, "Not assigned")).toHaveCount(0);
});

test("weekly review saves while typing, and only counts once finished", async ({ page }) => {
  const { db } = await signInAs(page, "honors", { now: "2027-02-14T20:00:00Z" });
  ok(await db.from("club_meetings").update({ agenda: "Ready" }).eq("date", day(3)).select());
  ok(await db.from("club_tasks").update({ done_at: "2027-02-12T20:00:00Z" }).eq("title", "Book the room and any speaker").is("done_at", null).select());
  await page.goto("/honors");
  await expect(page.getByText("Do the weekly review")).toBeVisible();
  await screenshot(page, "honors-review-due");
  await page.getByRole("link", { name: "Start" }).first().click();
  await page.getByLabel("1. What moved each goal?").fill("Class visits worked best.");
  await page.getByLabel("2. What is stuck?").click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const read = async () => ok(await db.from("club_reviews").select("moved, stuck, reviewed_on").eq("week_start", "2027-02-08").single());
  expect(await read()).toEqual({ moved: "Class visits worked best.", stuck: "", reviewed_on: "2027-02-07" });
  // Leaving halfway keeps the words and still asks.
  await page.goto("/honors");
  await expect(page.getByText("Do the weekly review")).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByLabel("1. What moved each goal?")).toHaveValue("Class visits worked best.");
  await page.getByLabel("2. What is stuck?").fill("The poster.");
  await page.getByRole("button", { name: "Finish review" }).click();
  await expect(page).toHaveURL("/honors");
  await expect(card(page, "Weekly review")).toContainText("Done for this week. Next one is Feb 21.");
  expect(await read()).toEqual({
    moved: "Class visits worked best.\n\n[Goal numbers that day: Reach more people 42; Remove barriers to joining 2]", stuck: "The poster.", reviewed_on: "2027-02-14",
  });

  // Next week compares with those numbers.
  await page.getByRole("button", { name: /Reach more people/ }).click();
  await page.getByLabel("So far").fill("50");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("50 of 120 people")).toBeVisible();
  await setNow(page, "2027-02-18T20:00:00Z");
  await page.goto("/honors/review");
  await expect(page.getByText("50 of 120, up 8")).toBeVisible();
  await page.getByText("Feb 8 to 14").click();
  await expect(page.getByText("The poster.")).toBeVisible();
  await expect(page.getByText("Goal numbers that day")).toHaveCount(0);
});

test("handover notes save and download as readable text", async ({ page }) => {
  await signInAs(page, "honors");
  await page.goto("/honors/events");
  await page.getByRole("link", { name: /Welcome social/ }).click();
  await expect(page.getByText("14 days ago")).toBeVisible();
  await screenshot(page, "honors-event-past");
  await page.getByRole("link", { name: "Write a handover note" }).click();
  const form = page.getByRole("dialog", { name: "New note" });
  await expect(form.getByLabel("Title")).toHaveValue("Welcome social");
  await form.getByRole("button", { name: "Save note" }).click();
  await expect(form.getByRole("alert")).toHaveText("Write at least one thing to pass on.");
  await form.getByLabel("Title").fill("Name tags — for next time");
  await form.getByLabel("What worked").fill("Big letters. “First names” only.");
  await screenshot(page, "honors-new-note", { fullPage: false });
  await form.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("4 notes")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download all notes" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("honors-club-handover-2027-02-12.txt");
  const text = await readFile(await file.path(), "utf8");
  expect(text).toContain("HONORS CLUB HANDOVER NOTES\n4 notes, newest first.");
  expect(text).toContain("Name tags — for next time\n");
  expect(text).toContain("Event: Welcome social, Friday, January 29, 2027, spent $180 of $200");
  expect(text).toContain("What worked:\nBig letters. “First names” only.");
  expect(text.indexOf("Name tags")).toBeLessThan(text.indexOf("Booking a room"));
  expect(text).not.toMatch(/undefined|null|[<>{}]/);
});
