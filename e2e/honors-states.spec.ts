import { expect, test, type Page } from "@playwright/test";
import { addDays } from "../src/lib/dates";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot, setNow, signInAs } from "./test-user";

const day = (n: number) => addDays(SAMPLE_DAY, n);
function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
const card = (page: Page, heading: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: heading, exact: true }) });

test("first visit: pick goals, choose a measure, snooze, and nothing to do", async ({ page }) => {
  const { db } = await signInAs(page, "honors", { sample: false });
  for (const [path, text, name] of [["meetings", "Add your next meeting.", "honors-no-meetings"], ["handover", "After each event, save what worked.", "honors-no-notes"], ["board", "No open tasks. Tasks from events", "honors-no-tasks"]]) {
    await page.goto(`/honors/${path}`);
    await expect(page.getByText(text)).toBeVisible();
    await screenshot(page, name);
  }
  await page.goto("/honors");
  await expect(page.getByText("Pick 3 things to achieve this term")).toBeVisible();
  await screenshot(page, "honors-first-visit");
  await page.getByRole("button", { name: "Pick goals" }).click();
  await screenshot(page, "honors-pick-goals", { fullPage: false });
  await page.getByRole("button", { name: "Save goals" }).click();
  await expect(page.getByText("Decide how to measure “Reach more people”")).toBeVisible();
  await expect(card(page, "This term")).toContainText("Choose the first problem");
  await expect(card(page, "This term").getByRole("button", { name: "Add a goal" })).toHaveCount(0);
  await screenshot(page, "honors-measure-goal");

  await page.getByRole("button", { name: "Choose", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Reach more people" });
  await form.getByRole("button", { name: "A number" }).click();
  await form.getByLabel("So far").fill("42");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toHaveText("Target needs to be more than 0.");
  await form.getByLabel("Target").fill("120");
  await form.getByLabel("What you count").fill("people");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("42 of 120 people")).toBeVisible();
  await page.getByRole("button", { name: /Reach more people/ }).click();
  await screenshot(page, "honors-edit-goal", { fullPage: false });
  await page.keyboard.press("Escape");

  // Two goals still have no measure. Snooze both.
  await expect(page.getByText(/Decide how to measure “Improve equity/)).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByText(/Decide how to measure “Build software/)).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByText("Nothing needs you now")).toBeVisible();
  await expect(page.getByText("Next: weekly review on Sunday.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nothing needs you now")).toBeVisible();
  await screenshot(page, "honors-nothing-to-do");
  expect(ok(await db.from("club_goals").select("snoozed_until").not("snoozed_until", "is", null)).map((g) => g.snoozed_until)).toEqual([day(7), day(7)]);

  // A finished goal makes room, stays visible, and cannot come back while three others are active.
  await page.getByRole("button", { name: /Build software/ }).click();
  await page.getByRole("button", { name: "Mark goal finished" }).click();
  await page.getByRole("button", { name: "Finished goals" }).click();
  await expect(page.getByText("Finished Feb 12")).toBeVisible();
  await screenshot(page, "honors-finished-goal");
  await page.getByRole("button", { name: "Add a goal" }).click();
  await page.getByLabel("Goal", { exact: true }).fill("Start a mentor program");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: /Start a mentor program/ })).toBeVisible();
  await page.getByRole("button", { name: /Build software/ }).click();
  await page.getByRole("button", { name: "Not finished after all" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("3 goals at a time is the limit.");
});

test("someone else's overdue task, Shyam's own, and Home shows the same", async ({ page }) => {
  await signInAs(page, "honors", { now: "2027-02-14T20:00:00Z" });
  await page.goto("/honors");
  await expect(page.getByText("Check in with the Secretary about “Book the room and any speaker”")).toBeVisible();
  await expect(page.getByText("Two days past its date.")).toBeVisible();
  await screenshot(page, "honors-check-in");
  await page.getByRole("button", { name: "New date" }).click();
  await page.getByLabel("Due").fill(day(20));
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByText("Write tomorrow’s meeting agenda")).toBeVisible();

  await setNow(page, "2027-02-17T20:00:00Z");
  await page.goto("/honors");
  await expect(card(page, "Next")).toContainText("Email the director about meeting times");
  await screenshot(page, "honors-own-overdue");
  await page.getByRole("button", { name: "Honors Club" }).click();
  const goals = page.getByRole("dialog", { name: "Goals" });
  await expect(goals).toContainText("Email the director about meeting times");
  await expect(goals).toContainText("42 of 120 people reached");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(card(page, "Next")).not.toContainText("Email the director about meeting times");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card(page, "Next")).toContainText("Email the director about meeting times");
});

test("officers: names only, who backs up whom, and inactive people", async ({ page }) => {
  const { db } = await signInAs(page, "honors");
  await page.goto("/honors/board");
  await page.getByRole("button", { name: "Open officers" }).click();
  const list = page.getByRole("dialog", { name: "Officers" });
  await expect(list.getByRole("button", { name: /secretary|treasurer|president|PR/i })).toHaveCount(8);
  await screenshot(page, "honors-officers", { fullPage: false });
  await list.getByRole("button", { name: /^Treasurer/ }).click();
  const form = page.getByRole("dialog", { name: "Treasurer", exact: true });
  await expect(form.getByText(/stores no emails, phone numbers or student IDs/)).toBeVisible();
  for (const bad of ["sam@example.test", "Sam 555-0100 123", "Sam 1234567"]) {
    await form.getByLabel("Name").fill(bad);
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByRole("alert")).toContainText("Only a name goes here.");
  }
  await form.getByLabel("Name").fill("Robin Example");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(list.getByText("Robin Example", { exact: true })).toBeVisible();
  await expect(list.getByText("Works with Robin Example")).toBeVisible();

  await list.getByRole("button", { name: /^PR assistant/ }).first().click();
  const assistant = page.getByRole("dialog", { name: "PR assistant" });
  await assistant.getByLabel("Works with").selectOption({ label: "Secretary" });
  await screenshot(page, "honors-officer", { fullPage: false });
  await assistant.getByRole("button", { name: "Save" }).click();
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card(page, "Secretary").getByRole("checkbox", { name: "Draft the poster" })).toBeVisible();

  await page.getByRole("button", { name: "Open officers" }).click();
  await list.getByRole("button", { name: /^Vice President/ }).click();
  const vice = page.getByRole("dialog", { name: "Vice President" });
  await vice.getByRole("button", { name: "Not active" }).click();
  await vice.getByRole("button", { name: "Save" }).click();
  await expect(list.getByText("Not active")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card(page, "Not assigned")).toContainText("Run the event");
  await expect(page.getByText("Seven people.")).toBeVisible();
  expect(ok(await db.from("club_tasks").select("id").eq("owner_kind", "unassigned"))).toHaveLength(4);
});

test("long names and large numbers fit, on a phone and a laptop", async ({ page }) => {
  const { db } = await signInAs(page, "honors");
  const long = "Interdisciplinary Undergraduate Research Conference and Community Celebration Evening";
  const word = "Wolfeschlegelsteinhausenbergerdorffvoralternwarengewissenhaft";
  ok(await db.from("club_goals").update({ title: `${long} ${word}`, target_number: 1234567, current_number: 987654.5, unit: "people across every campus" }).eq("position", 1).select());
  ok(await db.from("club_events").update({ title: `${long} ${word}`, budget: 1234567.89, spent: 2345678.9, notes: word }).eq("title", "Community night").select());
  ok(await db.from("club_people").update({ name: `Maximiliana ${word}` }).neq("role", "vice_president").select());
  ok(await db.from("club_tasks").update({ title: `Confirm ${long} ${word}` }).eq("title", "Update the member list").select());
  ok(await db.from("club_meetings").update({ agenda: `${long} ${word}`, notes: word }).lt("date", SAMPLE_DAY).select());
  ok(await db.from("club_handover_notes").update({ title: `${long} ${word}`, details: word }).eq("title", "Welcome social").select());
  for (const size of [{ width: 390, height: 844 }, laptop]) {
    await page.setViewportSize(size);
    for (const path of ["", "/events", "/meetings", "/board", "/handover", "/review"]) {
      await page.goto(`/honors${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator(".animate-pulse")).toHaveCount(0);
      await expectNoSidewaysScroll(page);
      await screenshot(page, `honors-long${path.replace("/", "-")}${size === laptop ? "-laptop" : ""}`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/honors/board?new=task");
  await page.getByRole("button", { name: "Assistants" }).click();
  const dialog = page.getByRole("dialog");
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await screenshot(page, "honors-long-task-form", { fullPage: false });
});

test("a failed save says so, keeps the words, and a wrong address says not found", async ({ page }) => {
  await signInAs(page, "honors");
  await page.goto("/honors/board?new=task");
  await page.getByLabel("Task", { exact: true }).fill("Keep these words");
  await page.route("**/honors/board**", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Could not reach the app.");
  await expect(page.getByLabel("Task", { exact: true })).toHaveValue("Keep these words");
  await screenshot(page, "honors-error", { fullPage: false });
  await page.unroute("**/honors/board**");
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(card(page, "You").getByRole("checkbox", { name: "Keep these words" })).toBeVisible();
  await page.goto("/honors/events/not-an-id");
  await expect(page.getByText("In 21 days")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Nothing here" })).toBeVisible();
});

test("the week form and loading shapes", async ({ page, browser }) => {
  await signInAs(page, "honors");
  await page.goto("/honors");
  await page.getByRole("button", { name: "Change" }).click();
  await expect(page.getByRole("dialog", { name: "This week" })).toBeVisible();
  await screenshot(page, "honors-week-form", { fullPage: false });
  // Without scripts the page keeps showing its loading shapes.
  const context = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const still = await context.newPage();
  await still.goto("/honors");
  await expect(still.locator(".animate-pulse").first()).toBeVisible();
  await still.screenshot({ path: "docs/screenshots/honors-loading.png", animations: "disabled" });
  await context.close();
});
