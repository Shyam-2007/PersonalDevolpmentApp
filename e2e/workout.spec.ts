import { expect, test, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, laptop, screenshot as takePicture, setNow, signInAs } from "./test-user";

type User = Awaited<ReturnType<typeof signInAs>>;
/** Makes the window as tall as the page first, so the bottom bar and the sticky timer sit where the mockup has them. */
async function screenshot(page: Page, name: string, { fullPage = true } = {}) {
  const size = page.viewportSize()!;
  if (fullPage) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  }
  await takePicture(page, name, { fullPage });
  await page.setViewportSize(size);
}
const saved = (page: Page) => expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toBeVisible({ timeout: 30_000 });
const unsaved = (page: Page) => expect(page.getByRole("status").filter({ hasText: /^Not saved yet$/ })).toBeVisible({ timeout: 30_000 });
const start = async (page: Page, name: string) => {
  await page.getByRole("button", { name: `Start ${name}`, exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Finish" })).toBeVisible({ timeout: 20_000 });
};
const row = (page: Page, exercise: string, set: number) => page.getByRole("group", { name: `Set ${set} of ${exercise}` });
const setsOf = async (user: User) => {
  const { data } = await user.db.from("workouts").select("id, finished_at, notes, workout_sets(id, exercise_position, set_number, weight, reps, done)").order("created_at", { ascending: false }).limit(1).single();
  return data!;
};
const bench = "Barbell Incline Bench Press - Medium Grip";

test("a full workout can be logged, and next time the previous numbers appear", async ({ page }) => {
  const user = await signInAs(page, "workout-full", { sample: false });
  await page.goto("/physique/workout");
  await expect(page.getByRole("heading", { name: "Arms" })).toBeVisible();
  await expect(page.getByText(/missed/i)).toHaveCount(0);
  await screenshot(page, "workout-start-empty");

  await start(page, "Chest Back");
  await expect(row(page, bench, 1).getByText("No previous result")).toBeAttached();
  // A tick without numbers explains what is missing.
  await row(page, bench, 1).getByRole("button").click();
  await expect(page.getByText("Add the weight first, or 0 for none.")).toBeVisible();
  for (const set of [1, 2, 3]) {
    await row(page, bench, set).getByLabel(/^Weight/).fill("137.5");
    await row(page, bench, set).getByLabel(/^Reps/).fill("12");
    await row(page, bench, set).getByRole("button").click();
    await expect(row(page, bench, set).getByRole("button")).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.getByLabel("Rest timer")).toContainText(/2:00|1:5\d/);
  await page.getByLabel("Notes").fill("Bench 3 felt good");
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("dialog")).toContainText("3 sets done. 12 are not ticked and will not count.");
  await page.getByRole("button", { name: "Finish and save" }).click();
  await expect(page.getByRole("heading", { name: "Sets this week" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Chest: 3 of 8 to 10 sets" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Triceps: 1.5 of 8 to 10 sets" })).toBeVisible();
  const done = await setsOf(user);
  expect(done.finished_at).not.toBeNull();
  expect(done.notes).toBe("Bench 3 felt good");

  await setNow(page, "2027-02-16T01:00:00.000Z");
  await page.reload();
  // The new week has not started, which is not a failure.
  await expect(page.getByText("Nothing logged yet this week.")).toBeVisible();
  await start(page, "Chest Back");
  await expect(row(page, bench, 1)).toContainText("137.5 × 12");
  await expect(row(page, bench, 1).getByLabel(/^Weight/)).toHaveValue("137.5");
  await expect(page.getByText("Try 140 to 142.5 lbs.")).toBeVisible();
  await screenshot(page, "workout-active-hint");
});

test("the active workout looks like the mockup", async ({ page }) => {
  const user = await signInAs(page, "workout-active");
  await page.goto("/physique/workout");
  await expect(page.getByRole("heading", { name: "Chest Back" })).toBeVisible();
  await screenshot(page, "workout-start");
  await start(page, "Chest Back");
  await setNow(page, "2027-02-13T01:24:00.000Z");
  await page.reload();
  await expect(page.getByText("24 min")).toBeVisible();
  await row(page, bench, 1).getByRole("button").click();
  await expect(page.getByLabel("Rest timer")).toBeVisible();
  await saved(page);
  await screenshot(page, "workout-active");

  // The timer is an end time, so a refresh does not start it again.
  await page.waitForTimeout(3000);
  await page.reload();
  await expect(page.getByLabel("Rest timer")).toContainText(/1:[0-5]\d/);
  await expect(row(page, bench, 1).getByRole("button")).toHaveAttribute("aria-pressed", "true");

  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "workout-active-laptop");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByLabel("Rest timer")).toHaveCount(0);

  // Sets and exercises can be added and removed, with undo.
  await page.getByRole("button", { name: `Add set to ${bench}` }).click();
  await expect(row(page, bench, 4)).toBeVisible();
  await page.getByRole("button", { name: `Options for ${bench}` }).click();
  await screenshot(page, "workout-exercise-options", { fullPage: false });
  await page.getByRole("button", { name: "Remove set 2" }).click();
  await expect(row(page, bench, 4)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, bench, 4)).toBeVisible();
  await page.getByRole("button", { name: "Options for Butterfly" }).click();
  await page.getByRole("button", { name: "Remove exercise" }).click();
  await expect(page.getByRole("region", { name: "Butterfly" })).toHaveCount(0);
  await saved(page);
  const { workout_sets: sets } = await setsOf(user);
  expect(sets.filter((s) => s.exercise_position === 1)).toHaveLength(4);
  expect(sets.filter((s) => s.exercise_position === 5)).toHaveLength(0);

  // Discarding asks first.
  await page.getByRole("button", { name: "Discard workout" }).click();
  await screenshot(page, "workout-discard", { fullPage: false });
  await page.getByRole("button", { name: "Keep going" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Discard workout" }).click();
  await page.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(page.getByText("Next workout")).toBeVisible();
  expect((await user.db.from("workouts").select("id").is("finished_at", null)).data).toHaveLength(0);
});

test("a lost connection and a refresh lose nothing and copy nothing", async ({ page, context }) => {
  const user = await signInAs(page, "workout-offline");
  await page.goto("/physique/workout");
  await start(page, "Chest Back");
  // Search works offline once the list is here.
  await page.getByRole("button", { name: "Add exercise" }).click();
  await expect(page.getByText("776 exercises")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await context.setOffline(true);
  await row(page, bench, 1).getByLabel(/^Reps/).fill("11");
  await row(page, bench, 1).getByRole("button").click();
  await row(page, bench, 2).getByRole("button").click();
  await page.getByRole("button", { name: `Add set to ${bench}` }).click();
  await page.getByRole("button", { name: "Add exercise" }).click();
  await page.getByLabel("Name").fill("pullups");
  await page.getByRole("dialog").getByRole("button", { name: /^Pullups/ }).click();
  await row(page, "Pullups", 1).getByLabel(/^Reps/).fill("9");
  await row(page, "Pullups", 1).getByRole("button").click();
  await unsaved(page);
  await expect(page.getByText("Your sets are kept on this phone")).toBeVisible();
  await screenshot(page, "workout-offline");

  // The page closes before the connection is back. Server saves are blocked until the check is done.
  let block = true;
  await page.route("**/physique/workout", (route) => (block && route.request().method() === "POST" ? route.abort() : route.continue()));
  await context.setOffline(false);
  await page.reload();
  await expect(row(page, bench, 1).getByLabel(/^Reps/)).toHaveValue("11");
  await expect(row(page, bench, 4)).toBeVisible();
  await expect(row(page, "Pullups", 1).getByRole("button")).toHaveAttribute("aria-pressed", "true");
  await unsaved(page);
  expect((await setsOf(user)).workout_sets.filter((s) => s.done)).toHaveLength(0);

  block = false;
  await saved(page);
  const check = async () => {
    const { workout_sets: sets } = await setsOf(user);
    expect(sets).toHaveLength(15 + 1 + 3);
    expect(sets.filter((s) => s.done)).toHaveLength(3);
    expect(sets.find((s) => s.exercise_position === 1 && s.set_number === 1)?.reps).toBe(11);
  };
  await check();
  await page.reload();
  await saved(page);
  await check();
  await expect(page.getByRole("region", { name: "Pullups" })).toHaveCount(1);

  // Finishing without a connection waits for it.
  await context.setOffline(true);
  await page.getByRole("button", { name: "Finish" }).click();
  await page.getByRole("button", { name: "Finish and save" }).click();
  await expect(page.getByText("Your workout finishes as soon as it can be saved.")).toBeVisible();
  await screenshot(page, "workout-finish-offline", { fullPage: false });
  await context.setOffline(false);
  await expect(page.getByText("Next workout")).toBeVisible({ timeout: 30_000 });
  await check();
});

test("starting twice quickly makes one workout", async ({ page, context }) => {
  const user = await signInAs(page, "workout-twice", { sample: false });
  const pages = [page, await context.newPage(), await context.newPage()];
  await Promise.all(pages.map((p) => p.goto("/physique/workout")));
  await Promise.all(pages.map((p) => p.getByRole("button", { name: "Start Legs", exact: true }).click()));
  for (const p of pages) await expect(row(p, "Barbell Squat", 3)).toBeVisible({ timeout: 30_000 });
  const { data } = await user.db.from("workouts").select("id, workout_sets(id)");
  expect(data).toHaveLength(1);
  expect(data![0].workout_sets).toHaveLength(15);
});

test("exercise search has filters and shows muscles", async ({ page }) => {
  await signInAs(page, "workout-search");
  await page.goto("/physique/workout");
  await page.getByRole("button", { name: "Empty workout" }).click();
  await expect(page.getByText("No exercises yet")).toBeVisible({ timeout: 20_000 });
  await screenshot(page, "workout-active-empty");
  await page.getByRole("button", { name: "Add exercise" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("press bench");
  await dialog.getByLabel("Muscle").selectOption("chest");
  await dialog.getByLabel("Equipment").selectOption("dumbbell");
  await expect(dialog.getByRole("button", { name: /Dumbbell Bench Press/ }).first()).toContainText("Chest, also");
  await screenshot(page, "workout-search", { fullPage: false });
  await dialog.getByLabel("Name").fill("zzzz");
  await expect(dialog.getByText("No exercise matches.")).toBeVisible();
  await screenshot(page, "workout-search-none", { fullPage: false });
  await dialog.getByLabel("Equipment").selectOption("");
  await dialog.getByLabel("Muscle").selectOption("");
  await dialog.getByLabel("Name").fill("barbell curl");
  await dialog.getByRole("button", { name: /^Barbell Curl/ }).first().click();
  // Added by hand, and last time's numbers are there.
  await expect(row(page, "Barbell Curl", 1)).toContainText("×");
});

test("changes left on the phone still arrive after the workout ended somewhere else", async ({ page, context }) => {
  const user = await signInAs(page, "workout-leftover", { sample: false });
  await page.goto("/physique/workout");
  await start(page, "Arms");
  await context.setOffline(true);
  await row(page, "Barbell Curl", 1).getByLabel(/^Weight/).fill("65");
  await row(page, "Barbell Curl", 1).getByLabel(/^Reps/).fill("10");
  await row(page, "Barbell Curl", 1).getByRole("button").click();
  await unsaved(page);
  let block = true;
  await page.route("**/physique/workout", (route) => (block && route.request().method() === "POST" ? route.abort() : route.continue()));
  await user.db.from("workouts").update({ finished_at: "2027-02-13T01:30:00Z" }).is("finished_at", null);
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText("Some sets from your last workout are not saved yet.")).toBeVisible();
  await screenshot(page, "workout-leftover");
  block = false;
  await expect(page.getByRole("progressbar", { name: "Biceps: 1 of 8 to 10 sets" })).toBeVisible({ timeout: 30_000 });
  const { workout_sets: sets } = await setsOf(user);
  expect(sets).toHaveLength(15);
  expect(sets.filter((s) => s.done)).toMatchObject([{ weight: 65, reps: 10 }]);
});

test("a search list that does not load says so", async ({ page }) => {
  await signInAs(page, "workout-list-error", { sample: false });
  let fail = () => {};
  const held = new Promise<void>((done) => { fail = done; });
  await page.route("**/physique/workout/exercises", async (route) => { await held; await route.abort(); });
  await page.goto("/physique/workout/templates/new");
  await page.getByRole("button", { name: "Add exercise" }).click();
  await expect(page.getByText("Loading exercises")).toBeAttached();
  await page.screenshot({ path: "docs/screenshots/workout-search-loading.png", animations: "disabled" });
  fail();
  await expect(page.getByText("The exercise list did not load.")).toBeVisible();
  await screenshot(page, "workout-search-error", { fullPage: false });
  await page.unroute("**/physique/workout/exercises");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("776 exercises")).toBeVisible();
});

test("templates can be made, changed and deleted", async ({ page }) => {
  const user = await signInAs(page, "workout-templates");
  await page.goto("/physique/workout");
  await page.getByRole("link", { name: "New template" }).click();
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText("Give the template a name.")).toBeVisible();
  await screenshot(page, "workout-template-error");
  await page.getByLabel("Name").fill("Push day");
  for (const [text, name] of [["dips - chest", /^Dips - Chest/], ["pushups", /^Pushups Body/]] as const) {
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByRole("dialog").getByLabel("Name").fill(text);
    await page.getByRole("dialog").getByRole("button", { name }).first().click();
  }
  await page.getByRole("button", { name: "Move Pushups up" }).click();
  await page.getByLabel("Sets").first().fill("4");
  await page.getByLabel("Reps from").first().fill("20");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText("The first number of reps has to be the smaller one.")).toBeVisible();
  await page.getByLabel("Reps to").first().fill("25");
  await page.getByLabel("Rest").first().selectOption("90");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page).toHaveURL("/physique/workout");
  const { data } = await user.db.from("templates").select("suggested, template_items(position, sets, reps_min, reps_max, rest_seconds, exercises(name))").eq("name", "Push day");
  expect(data).toHaveLength(1);
  expect(data![0].template_items.find((i) => i.position === 1)).toMatchObject({ sets: 4, reps_min: 20, reps_max: 25, rest_seconds: 90, exercises: { name: "Pushups" } });

  await page.getByRole("link", { name: "Edit Push day" }).click();
  await expect(page.getByLabel("Name")).toHaveValue("Push day");
  await page.getByRole("button", { name: "Remove Dips - Chest Version" }).click();
  // Leaving with changes asks first.
  await page.getByRole("link", { name: "Back to Workout" }).click();
  await expect(page.getByRole("dialog", { name: "Throw away your changes?" })).toBeVisible();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page).toHaveURL("/physique/workout");
  await expect(page.getByRole("link", { name: "Edit Push day" })).toContainText("1 exercise");

  await page.getByRole("link", { name: "Edit Arms" }).click();
  await expect(page.getByLabel("Name")).toHaveValue("Arms");
  await screenshot(page, "workout-template-editor");
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await expect(page.getByText("Template saved")).toHaveCount(0);
  await screenshot(page, "workout-template-editor-laptop");
  await page.goto("/physique/workout");
  await page.getByRole("link", { name: "Edit Push day" }).click();
  await page.getByRole("button", { name: "Delete template" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL("/physique/workout");
  await expect(page.getByRole("link", { name: "Edit Push day" })).toHaveCount(0);
});

test("history, records and the laptop view", async ({ page }) => {
  await signInAs(page, "workout-history");
  await page.setViewportSize(laptop);
  await page.goto("/physique/workout");
  await expect(page.getByText("Personal records")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "workout-start-laptop");
  await page.goto("/physique/workout/history");
  await expectNoSidewaysScroll(page);
  await screenshot(page, "workout-history-laptop");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText(/missed/i)).toHaveCount(0);
  await screenshot(page, "workout-history");
  await page.getByRole("button", { name: "Show more workouts" }).click();
  await page.getByRole("link", { name: /^Arms/ }).first().click();
  await expect(page.getByRole("heading", { name: "Barbell Curl" })).toBeVisible();
  await screenshot(page, "workout-history-one");
});

test("long names, large numbers and a start that fails", async ({ page, context }) => {
  const user = await signInAs(page, "workout-long", { sample: false });
  const { data: exercise } = await user.db.from("exercises").select("id").eq("name", bench).single();
  const { data: long } = await user.db.from("exercises").select("id").eq("name", "Lying Close-Grip Barbell Triceps Extension Behind The Head").single();
  const name = "Upper body strength with a very long name for the gym near campus";
  const { data: template } = await user.db.from("templates").insert({ name, position: 0 }).select("id").single();
  await user.db.from("template_items").insert([exercise!.id, long!.id].map((exercise_id, i) => ({
    template_id: template!.id, exercise_id, position: i + 1, sets: 3, reps_min: 100, reps_max: 120, rest_seconds: 3600 })));
  const { data: workout } = await user.db.from("workouts").insert({
    date: "2027-02-10", name, template_id: template!.id, started_at: "2027-02-11T01:00:00Z", finished_at: "2027-02-11T04:20:00Z" }).select("id").single();
  await user.db.from("workout_sets").insert([1, 2, 3].flatMap((n) => [exercise!.id, long!.id].map((exercise_id, i) => ({
    workout_id: workout!.id, exercise_id, exercise_position: i + 1, set_number: n, weight: 1102.5, reps: 120, done: true, reps_min: 100, reps_max: 120, rest_seconds: 3600 }))));

  await page.goto("/physique/workout");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Start Legs", exact: true }).click();
  await expect(page.getByText("Could not reach the app.")).toBeVisible();
  await screenshot(page, "workout-start-error");
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Personal records" })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "workout-start-long");
  await start(page, name);
  await row(page, bench, 1).getByRole("button").click();
  await expect(page.getByLabel("Rest timer")).toContainText(/60:00|59:5\d/);
  await saved(page);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "workout-active-long");
});
