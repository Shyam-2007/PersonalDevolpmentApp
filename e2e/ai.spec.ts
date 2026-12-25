import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, instantAt } from "../src/lib/dates";
import type { Database } from "../src/lib/db/types";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot, setNow, signInAs } from "./test-user";

type Db = SupabaseClient<Database>;
type Change = Database["public"]["Tables"]["ai_concepts"]["Update"];
const day = (n: number) => addDays(SAMPLE_DAY, n);
const at = (n: number, time = "17:00") => instantAt(day(n), time).toISOString();
const monday = at(3, "09:00");

function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
const conceptAt = async (db: Db, position: number) => ok(await db.from("ai_concepts").select("*").eq("position", position).single());
const change = async (db: Db, position: number, values: Change) => void ok(await db.from("ai_concepts").update(values).eq("position", position).select().single());
const answers = async (db: Db, position: number) =>
  ok(await db.from("ai_explanations").select("*").eq("concept_id", (await conceptAt(db, position)).id).order("created_at"));
const answer = async (db: Db, position: number, date: string, result: "clear" | "not_yet", text: string) =>
  void ok(await db.from("ai_explanations").insert({ concept_id: (await conceptAt(db, position)).id, date, result, text }).select());
const makeHeavy = async (db: Db) => void ok(await db.from("week_modes").upsert({ week_start: day(-4), mode: "heavy", set_by_hand: true }, { onConflict: "user_id,week_start" }).select());

const card = (page: Page, heading: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: heading, exact: true }) });
const box = (page: Page) => page.getByRole("textbox", { name: /^Your explanation/ });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

test("this week matches the mockups on a phone and a laptop", async ({ page }) => {
  await signInAs(page, "ai-week");
  await page.goto("/ai");
  await expect(page.getByText("Feb 8 to 14")).toBeVisible();
  await expect(page.getByText("Explain gradient descent in your words")).toBeVisible();
  await expect(page.getByText("Concept 5 of 13, neural networks")).toBeVisible();
  await expect(box(page)).toHaveValue(/hill of errors/);
  const resource = page.getByRole("link", { name: "Open Gradient descent in a new tab" });
  await expect(resource).toHaveAttribute("target", "_blank");
  await expect(resource).toHaveAttribute("rel", "noopener noreferrer");
  await expectNoSidewaysScroll(page);
  await screenshot(page, "ai-this-week");
  await press(page, "Write it");
  await expect(box(page)).toBeFocused();
  await expect(box(page)).toBeInViewport();

  await page.getByRole("button", { name: "AI", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("Concept 5 of 13")).toBeVisible();
  await page.keyboard.press("Escape");

  for (const [width, name] of [[laptop.width, "laptop"], [800, "tablet"]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/ai");
    await expect(box(page)).toBeVisible();
    await expectNoSidewaysScroll(page);
    await screenshot(page, `ai-this-week-${name}`);
  }
});

test("a first visit goes from resource to explained in one sitting", async ({ page }) => {
  const { db } = await signInAs(page, "ai-first", { sample: false });
  await page.goto("/ai");
  await expect(page.getByText("Read Linear regression", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open", exact: true })).toHaveAttribute("rel", "noopener noreferrer");
  await expect(box(page)).toHaveCount(0);
  await expect(page.getByText("Pick something small you could finish in about 4 hours.")).toBeVisible();
  expect((await conceptAt(db, 1)).status).toBe("waiting");
  await screenshot(page, "ai-first-visit");

  await page.getByRole("checkbox", { name: "Read: Linear regression" }).click();
  await expect(box(page)).toBeVisible();
  await expect.poll(async () => (await conceptAt(db, 1)).status).toBe("active");
  await press(page, "I did it");
  await expect(page.getByText("Explain linear regression in your words")).toBeVisible();

  await press(page, "Clear");
  await expect(page.getByRole("alert").filter({ hasText: "Write a sentence or two first." })).toBeVisible();
  await screenshot(page, "ai-needs-text");
  await box(page).fill("A line that misses the points by as little as possible.");
  await press(page, "Clear");
  await expect(page.getByText("Done for this week")).toBeVisible();
  await expect(page.getByText("Next Monday: sorting things into groups.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Explain it back" })).toBeChecked();
  await expect(box(page)).toHaveCount(0);
  await expect(page.getByText("Saved as clear.")).toBeHidden({ timeout: 10_000 });
  await screenshot(page, "ai-week-done");
  const rows = await answers(db, 1);
  expect(rows.map((r) => [r.result, r.text])).toEqual([["clear", "A line that misses the points by as little as possible."]]);
  expect(await conceptAt(db, 1)).toMatchObject({ status: "clear", started_on: SAMPLE_DAY });

  await setNow(page, monday);
  await page.reload();
  await expect(page.getByText("Read Classification", { exact: true })).toBeVisible();
});

test("drafts save by themselves, survive a reload and never double", async ({ page, context }) => {
  const { db } = await signInAs(page, "ai-draft");
  ok(await db.from("ai_explanations").delete().is("result", null).select());
  await page.goto("/ai");
  const second = await context.newPage();
  await second.goto("/ai");
  await Promise.all([page, second].map(async (p, i) => {
    await box(p).fill(`Words from tab ${i}`);
    await box(p).blur();
    await expect(p.getByText("Saved", { exact: true })).toBeVisible();
  }));
  for (const words of ["One", "One two", "One two three"]) {
    await box(page).fill(words);
    await box(page).blur();
  }
  await expect.poll(async () => (await answers(db, 5)).map((r) => [r.result, r.text])).toEqual([[null, "One two three"]]);
  await second.close();
  await page.reload();
  await expect(box(page)).toHaveValue("One two three");

  await box(page).fill("One two three four");
  await press(page, "Not yet");
  await expect(card(page, "Saved")).toBeVisible();
  await page.waitForTimeout(1500); // Longer than the autosave delay.
  expect((await answers(db, 5)).map((r) => [r.result, r.text])).toEqual([["not_yet", "One two three four"]]);
});

test("Not yet comes back the next Monday, with the old answer hidden until the new one is given", async ({ page }) => {
  const { db } = await signInAs(page, "ai-back");
  await page.goto("/ai");
  await box(page).fill("My first try at it.");
  await press(page, "Not yet");
  await expect(page.getByText("This one comes back on Monday, Feb 15, next to the new concept. Watching the video once more first is fine.")).toBeVisible();
  await screenshot(page, "ai-not-yet");
  await press(page, "OK");
  await expect(card(page, "Saved")).toHaveCount(0);
  await expect(page.getByText("Work on Protein sorter")).toBeVisible();
  expect(await conceptAt(db, 5)).toMatchObject({ status: "review", review_on: day(3) });

  await setNow(page, at(2, "20:00"));
  await page.reload();
  await expect(page.getByText("Work on Protein sorter")).toBeVisible();
  await expect(box(page)).toHaveCount(0);

  await setNow(page, monday);
  await page.reload();
  await expect(page.getByText("Explain gradient descent again")).toBeVisible();
  await expect(page.getByRole("heading", { name: "How errors flow back" })).toBeVisible();
  expect(await page.content()).not.toContain("My first try at it.");
  await screenshot(page, "ai-came-back");
  await page.goto("/ai/path");
  await page.getByRole("button", { name: /How it improves/ }).click();
  await expect(page.getByText("Your earlier answer shows after you explain it again on This week.")).toBeVisible();
  expect(await page.content()).not.toContain("My first try at it.");

  await page.goto("/ai");
  await press(page, "Write it");
  await box(page).fill("Steps downhill, smaller as it gets flat.");
  await press(page, "Clear");
  await expect(page.getByText("My first try at it.")).toBeVisible();
  await screenshot(page, "ai-came-back-answered");
  await press(page, "OK");
  await expect(page.getByText("Watch Backpropagation", { exact: true })).toBeVisible();
  expect((await conceptAt(db, 5)).status).toBe("clear");
  expect((await answers(db, 5)).map((r) => r.result)).toEqual(["not_yet", "clear"]);
});

test("an unfinished concept carries over, and two waiting stop a new one", async ({ page }) => {
  const { db } = await signInAs(page, "ai-two");
  await setNow(page, at(10));
  await page.goto("/ai");
  await expect(page.getByRole("heading", { name: "How it improves" })).toBeVisible();
  await expect(page.getByText(/late|overdue|missed/i)).toHaveCount(0);

  await setNow(page, at(0));
  ok(await db.from("ai_explanations").delete().is("result", null).select());
  await change(db, 4, { status: "review", review_on: day(-11), started_on: day(-18) });
  ok(await db.from("ai_explanations").delete().eq("concept_id", (await conceptAt(db, 4)).id).select());
  await answer(db, 4, day(-16), "not_yet", "Old words about networks");
  await change(db, 5, { status: "review", review_on: day(-4), started_on: day(-11) });
  await answer(db, 5, day(-8), "not_yet", "Old words about steps");
  await page.reload();
  const blocked = card(page, "No new concept this week");
  await expect(blocked.getByText("Two ideas are coming back. Explain those first.")).toBeVisible();
  await expect(blocked.getByText("From two weeks ago")).toBeVisible();
  await expect(page.getByRole("heading", { name: "How errors flow back" })).toHaveCount(0);
  await expect(box(page)).toHaveCount(2);
  await screenshot(page, "ai-two-waiting");

  await box(page).first().fill("Layers of small sums.");
  await card(page, "Explain it back").first().getByRole("button", { name: "Clear" }).click();
  await press(page, "OK");
  await expect(blocked.getByRole("checkbox", { name: "What a neural network is" })).toBeChecked();
  await expect(page.getByText("Explain gradient descent again")).toBeVisible();
  await expect(page.getByRole("heading", { name: "How errors flow back" })).toHaveCount(0);

  await setNow(page, monday);
  await page.reload();
  await expect(page.getByRole("heading", { name: "How errors flow back" })).toBeVisible();
});

test("a heavy week asks for the resource only", async ({ page }) => {
  const { db } = await signInAs(page, "ai-heavy");
  await makeHeavy(db);
  await change(db, 5, { resource_done_at: null, tried_at: null });
  await page.goto("/ai");
  await expect(page.getByText("Watch 10 minutes of Gradient descent")).toBeVisible();
  await expect(page.getByText("About 10 min a day for AI")).toBeVisible();
  await expect(page.getByText(/Paused while classes are heavy/)).toBeVisible();
  await screenshot(page, "ai-heavy-week");
  await page.getByRole("checkbox", { name: "Watch: Gradient descent" }).click();
  await expect(page.getByText("Enough for a heavy week")).toBeVisible();
  await screenshot(page, "ai-heavy-week-done");
});

test("the path: count, opened concept, explain again, swap, skip, move, edit and add", async ({ page }) => {
  const { db } = await signInAs(page, "ai-path");
  await page.goto("/ai/path");
  await expect(page.getByText("At one a week, the last one lands around Apr 11.")).toBeVisible();
  await expect(card(page, "2. Neural networks").getByText("1 of 3")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "ai-path");

  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /What a neural network is/ }).click();
  await expect(dialog.getByText("A made-up explanation in plain words.")).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Open the resource" })).toHaveAttribute("rel", "noopener noreferrer");
  await expect(dialog.getByRole("button", { name: "Skip it" })).toHaveCount(0);
  await screenshot(page, "ai-path-concept", { fullPage: false });
  await dialog.getByRole("button", { name: "Explain it again" }).click();
  await expect(dialog.getByText("A made-up explanation in plain words.")).toHaveCount(0);
  await screenshot(page, "ai-path-explain-again", { fullPage: false });
  await box(page).fill("Small sums, in layers.");
  await dialog.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(dialog.getByText("A made-up explanation in plain words.")).toBeVisible();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog.getByText("Small sums, in layers.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: /How errors flow back/ }).click();
  await screenshot(page, "ai-path-waiting-concept", { fullPage: false });
  await dialog.getByRole("button", { name: "Swap resource" }).click();
  await dialog.getByLabel("Link").fill("javascript:alert(1)");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).toContainText("The link needs to start with https://");
  await screenshot(page, "ai-path-link-error", { fullPage: false });
  await dialog.getByLabel("Resource").fill("Backprop, by hand");
  await dialog.getByLabel("Link").fill("https://example.com/backprop");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("link", { name: "Open the resource" })).toHaveAttribute("href", "https://example.com/backprop");
  await dialog.getByRole("button", { name: "Skip it" }).click();
  const row = page.getByRole("button", { name: /How errors flow back/ });
  await expect(row).toContainText("Skipped");
  await expect(page.getByText(/^Skipped\. Open it/)).toBeHidden({ timeout: 10_000 });
  await screenshot(page, "ai-path-skipped");
  await row.click();
  await dialog.getByRole("button", { name: "Bring it back" }).click();
  await expect(dialog.getByRole("button", { name: "Skip it" })).toBeVisible();
  await dialog.getByRole("button", { name: "Move up" }).click();
  await expect.poll(async () => (await conceptAt(db, 5)).title).toBe("How errors flow back");
  await dialog.getByRole("button", { name: "Edit" }).click();
  await dialog.getByLabel("Concept").fill("Errors, traced back");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("heading", { name: "Errors, traced back" })).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  await press(page, "Add a concept");
  await dialog.getByLabel("Concept").fill("Tokens");
  await dialog.getByLabel("Stage").selectOption({ label: "3. Language models" });
  await screenshot(page, "ai-path-add", { fullPage: false });
  await dialog.getByRole("button", { name: "Add concept" }).click();
  await expect(card(page, "3. Language models").getByRole("button", { name: /Tokens/ })).toContainText("10");
  await expect(page.getByText("of 14")).toBeVisible();
});

test("a finished path", async ({ page }) => {
  const { db } = await signInAs(page, "ai-finished");
  ok(await db.from("ai_concepts").update({ status: "clear", started_on: day(-30) }).gte("position", 1).select());
  ok(await db.from("ai_projects").update({ status: "finished", finished_on: day(-1) }).eq("title", "Protein sorter").select());
  await page.goto("/ai/path");
  await expect(page.getByText("All 13 explained")).toBeVisible();
  await screenshot(page, "ai-path-finished");
  await page.goto("/ai");
  await expect(page.getByText("All 13 explained")).toBeVisible();
  await expect(page.getByText("That is this month’s project done.")).toBeVisible();
  await screenshot(page, "ai-path-finished-week");
});

test("projects: note, finishing with what broke and what was learned, and a new one", async ({ page }) => {
  const { db } = await signInAs(page, "ai-projects");
  await page.goto("/ai/projects");
  await expect(page.getByText("Sort 20 foods with a simple rule and count its mistakes. Started Feb 3, about 4 hours.")).toBeVisible();
  await expect(card(page, "Personal Development App").getByText(/^Project number one, started/)).toBeVisible();
  await expect(card(page, "Finish Protein sorter")).toHaveCount(0);
  await press(page, "Add a project");
  await expect(page.getByRole("dialog").getByText(/^Finish Protein sorter first/)).toBeVisible();
  await press(page, "OK");
  await screenshot(page, "ai-projects");

  await page.getByRole("button", { name: "Write a note" }).first().click();
  await page.getByLabel("Where are you with it?").fill("Twelve foods sorted.");
  await screenshot(page, "ai-project-note", { fullPage: false });
  await press(page, "Save note");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Twelve foods sorted.")).toBeVisible();

  await press(page, "Finish it");
  await page.getByLabel("What did you build?").fill("A rule that sorts foods by protein per 100 g");
  await expectNoSidewaysScroll(page);
  await screenshot(page, "ai-projects-finish");
  await press(page, "Finish project");
  await expect(page.getByText("Write a sentence or two.")).toHaveCount(2);
  await page.getByLabel("What broke? (needed)").fill("Beans were counted as low.");
  await page.getByLabel("What did you learn? (needed)").fill("One number is not enough.");
  await page.getByLabel("Link (optional)").fill("javascript:alert(1)");
  await press(page, "Finish project");
  await expect(page.getByText("The link needs to start with https:// or http://.")).toBeVisible();
  await screenshot(page, "ai-projects-finish-error");
  await page.getByLabel("Link (optional)").fill("https://example.com/sorter");
  await press(page, "Finish project");
  await expect(card(page, "Protein sorter").getByText("Finished Feb 12")).toBeVisible();
  const link = page.getByRole("link", { name: "Open the project" });
  await expect(link).toHaveAttribute("href", "https://example.com/sorter");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(card(page, "Personal Development App").getByText("Open", { exact: true })).toBeVisible();
  await expect(page.getByText("Project finished.")).toBeHidden({ timeout: 10_000 });
  await screenshot(page, "ai-no-project");

  await card(page, "This month’s project").getByRole("button", { name: "Add a project" }).click();
  await page.getByLabel("Name").fill("Next word guesser");
  await screenshot(page, "ai-project-add", { fullPage: false });
  await page.getByRole("button", { name: "Add project", exact: true }).dblclick();
  await expect(page.getByText("This month", { exact: true })).toBeVisible();
  expect(ok(await db.from("ai_projects").select("id").eq("title", "Next word guesser"))).toHaveLength(1);
});

test("a first visit has this app as the first project", async ({ page }) => {
  await signInAs(page, "ai-project-first", { sample: false });
  await page.goto("/ai/projects");
  await expect(card(page, "Personal Development App").getByText(/^Project number one, started/)).toBeVisible();
  await expect(card(page, "Personal Development App").getByText("Open", { exact: true })).toBeVisible();
  await screenshot(page, "ai-projects-first-visit");
});

test("long names, loading and a lost connection", async ({ page, browser }) => {
  const { db } = await signInAs(page, "ai-long");
  const long = "Understanding why regularization discourages overconfident interpretations in overparameterized architectures";
  const word = "Pneumonoultramicroscopicsilicovolcanoconiosis".repeat(2);
  await change(db, 5, { title: long, resource_title: `${long} ${word}`, resource_url: "https://a-very-long-subdomain-name.of-some-university-department.example.edu/lecture", try_this: `${long} ${word}` });
  await change(db, 3, { title: word });
  await change(db, 8, { title: long, status: "review", review_on: day(3) });
  ok(await db.from("ai_projects").update({ title: `${long} ${word}`, goal: `${long} ${word}`, latest_note: word }).eq("status", "active").select());
  for (const [path, name] of [["/ai", "week"], ["/ai/path", "path"], ["/ai/projects", "projects"]]) {
    for (const [size, end] of [[{ width: 390, height: 844 }, ""], [laptop, "-laptop"]] as const) {
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator(".animate-pulse")).toHaveCount(0);
      await expectNoSidewaysScroll(page);
      await screenshot(page, `ai-long-${name}${end}`);
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ai");
  await box(page).fill("Words written on a train");
  await page.context().setOffline(true);
  await press(page, "Clear");
  await expect(page.getByText("Could not reach the app. Check your connection and try again.")).toBeVisible();
  await expect(box(page)).toHaveValue("Words written on a train");
  await screenshot(page, "ai-offline");
  await page.context().setOffline(false);
  await press(page, "Clear");
  await expect(page.getByRole("checkbox", { name: "Explain it back" })).toBeChecked();
  expect((await answers(db, 5)).map((r) => r.result)).toEqual(["clear"]);

  // Without scripts the page keeps showing its loading shapes.
  const plain = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const still = await plain.newPage();
  await still.goto("/ai");
  await expect(still.getByText("Loading", { exact: true })).toBeAttached();
  await still.screenshot({ path: "docs/screenshots/ai-loading.png", animations: "disabled" });
  await plain.close();
});

test("path and projects on a laptop", async ({ page }) => {
  await signInAs(page, "ai-laptop");
  await page.setViewportSize(laptop);
  for (const name of ["path", "projects"]) {
    await page.goto(`/ai/${name}`);
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    await expectNoSidewaysScroll(page);
    await screenshot(page, `ai-${name}-laptop`);
  }
});
