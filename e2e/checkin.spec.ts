import { expect, test, type Page } from "@playwright/test";
import { addDays, dateRange } from "../src/lib/dates";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot as takePicture, setNow, signInAs, type newUser } from "./test-user";

type Db = Awaited<ReturnType<typeof newUser>>["db"];
const day = (offset: number) => addDays(SAMPLE_DAY, offset);
const ok = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };
const targets = async (db: Db) => (await db.from("targets").select("*").order("created_at")).data!;
const latest = async (db: Db) => (await db.from("check_ins").select("*").order("period_end", { ascending: false }).limit(1).single()).data!;

/** On a page this long, Playwright leaves the fixed bar in the middle and it covers a card. A window as tall as the page puts it at the end. */
async function screenshot(page: Page, name: string, options?: { fullPage: boolean }) {
  const size = page.viewportSize()!;
  if (options?.fullPage !== false) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  }
  await takePicture(page, name, options);
  await page.setViewportSize(size);
}

/** Two well logged weeks: the first at 200 lbs, the second at `now`. */
async function logs(db: Db, now: number, previousWaist: number | null = 33) {
  const days = dateRange(day(-13), 14);
  ok(await db.from("food_logs").insert(days.map((date) => ({ date, meal: "lunch" as const, food_name: "Sample plate", grams: 900, kcal: 2640, protein: 178, carbs: 298, fat: 80 }))));
  ok(await db.from("body_weights").insert(days.map((date, i) => ({ date, weight: i < 7 ? 200 : now }))));
  if (previousWaist) {
    ok(await db.from("check_ins").insert({ period_start: day(-28), period_end: day(-15), waist_in: previousWaist, decision: "accepted",
      suggestion: { rule: 4, calories: 2650, protein_g: 180, carbs_g: 300, fat_g: 80, title: "Keep 2,650 kcal", reason: "On pace." }, reason: "On pace." }));
  }
}
async function answer(page: Page, waist: string) {
  await page.goto("/physique/check-in");
  await page.getByLabel("Waist at the navel, inches").fill(waist);
  for (const [name, value] of [["Energy", "4"], ["Hunger", "3"], ["Sleep", "2"]]) await page.getByRole("group", { name, exact: true }).getByRole("button", { name: value }).click();
  await page.getByRole("button", { name: "See the suggestion" }).click();
  await expect(page.getByRole("heading", { name: "Your answers" })).toBeVisible();
}
/** A plain colored picture, with a made-up location hidden in it the way a phone does. */
async function plainPhoto(page: Page, color: string, width = 2400, height = 3200) {
  const base64 = await page.evaluate(([c, w, h]) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const context = canvas.getContext("2d")!;
    context.fillStyle = c as string;
    context.fillRect(0, 0, w as number, h as number);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  }, [color, width, height] as const);
  const jpeg = Buffer.from(base64, "base64");
  const secret = Buffer.from("Exif\0\0GPS-SAMPLE-LOCATION");
  const segment = Buffer.concat([Buffer.from([0xff, 0xe1, 0, secret.length + 2]), secret]);
  return { name: "plain.jpg", mimeType: "image/jpeg", buffer: Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)]) };
}
async function choosePhoto(page: Page, button: string, file: { name: string; mimeType: string; buffer: Buffer }) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: button }).click();
  await (await chooser).setFiles(file);
}

test("a full check-in: filled in from logs, answered, accepted once", async ({ page, context }) => {
  const { db } = await signInAs(page, "checkin");
  await page.goto("/physique/check-in");
  await expect(page.getByText("Jan 30 to Feb 12, 13 of 14 days logged")).toBeVisible();
  await expect(page.getByText("This check-in was due Thu, Feb 11.")).toBeVisible();
  await expect(page.getByText("33.5 in")).toBeVisible();
  await screenshot(page, "checkin-questions");

  await answer(page, "33.5");
  const card = page.getByRole("region", { name: "Suggested change" });
  await expect(card).toContainText("2,650 to 2,500 kcal");
  await expect(card).toContainText("Carbs 300 to 263 g, protein stays 180");
  for (const [i, angle] of ["front", "side", "back"].entries()) {
    await choosePhoto(page, `Add ${angle} photo`, await plainPhoto(page, ["#4a5a6a", "#5a6a5a", "#6a5a4a"][i], 300, 400));
    await expect(page.getByRole("button", { name: `Open ${angle} photo` })).toBeVisible();
  }
  await page.reload();
  await expect(card).toBeVisible();
  await screenshot(page, "checkin-main");
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "checkin-main-laptop");
  await page.setViewportSize({ width: 800, height: 900 });
  await expectNoSidewaysScroll(page);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await targets(db)).toHaveLength(1);

  // The same suggestion open twice, both tapped at once, and one of them double tapped.
  const second = await context.newPage();
  await second.goto("/physique/check-in");
  await Promise.all([card.getByRole("button", { name: "Accept" }).dblclick(), second.getByRole("button", { name: "Accept" }).click()]);
  await expect(page.getByText("Next check-in")).toBeVisible();
  await expect(second.getByText("Next check-in")).toBeVisible();
  await second.close();
  const rows = await targets(db);
  expect(rows).toHaveLength(2);
  expect(rows[1]).toMatchObject({ start_date: SAMPLE_DAY, calories: 2500, protein_g: 180, carbs_g: 263, fat_g: 80, water_oz: 100, phase: "recomp" });
  expect(await latest(db)).toMatchObject({ decision: "accepted", period_end: SAMPLE_DAY });

  await expect(page.getByText("Fri, Feb 26")).toBeVisible();
  await expect(page.getByText("In 14 days.")).toBeVisible();
  await page.reload();
  await screenshot(page, "checkin-decided");

  await page.getByRole("link", { name: /Jan 15 to 28/ }).click();
  await expect(page.getByRole("heading", { name: "Past check-in", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit answers" })).toHaveCount(0);
  await expect(page.getByText("You are losing at the planned pace.")).toBeVisible();
  await screenshot(page, "checkin-past");
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "checkin-past-laptop");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Back to check-ins" }).click();
  await expect(page.getByText("Next check-in")).toBeVisible();

  await setNow(page, "2027-02-27T01:00:00.000Z");
  await page.reload();
  await expect(page.getByText("Your check-in is due today.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Jan 30 to Feb 12/ })).toBeVisible();
});

test("rejecting changes nothing in targets", async ({ page }) => {
  const { db } = await signInAs(page, "checkin-reject", { sample: false });
  await logs(db, 199.8);
  const before = await targets(db);
  await answer(page, "33");
  await expect(page.getByText("You averaged 2,640 kcal. Weight fell 0.1% a week, under the 0.25% target, and your waist held steady.")).toBeVisible();
  await screenshot(page, "checkin-remove");
  await page.getByRole("button", { name: "Keep 2,650" }).dblclick();
  await expect(page.getByText("Next check-in")).toBeVisible();
  expect(await targets(db)).toEqual(before);
  expect(await latest(db)).toMatchObject({ decision: "rejected", suggestion: { rule: 6, calories: 2500 } });
  await expect(page.getByText("2,650 kcal", { exact: true })).toBeVisible();
});

test("adding calories, and a suggestion that went out of date", async ({ page }) => {
  const { db } = await signInAs(page, "checkin-add", { sample: false });
  await logs(db, 198);
  const bench = (await db.from("exercises").select("id").eq("slug", "Barbell_Bench_Press_-_Medium_Grip").single()).data!.id;
  for (const offset of [-9, -5, -2]) {
    const workout = (await db.from("workouts").insert({ date: day(offset), name: "Chest", finished_at: `${day(offset)}T20:00:00Z` }).select("id").single()).data!.id;
    ok(await db.from("workout_sets").insert({ workout_id: workout, exercise_id: bench, set_number: 1, weight: 185, reps: 6, done: true }));
  }
  await answer(page, "33");
  await expect(page.getByText("Try 1 to 2 more weekly sets for chest.")).toBeVisible();
  await expect(page.getByText("2,650 to 2,800 kcal")).toBeVisible();
  await screenshot(page, "checkin-add");
  ok(await db.from("targets").insert({ start_date: SAMPLE_DAY, calories: 2800, protein_g: 180, carbs_g: 337, fat_g: 80, water_oz: 100 }));
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("so the suggestion was worked out again")).toBeVisible();
  await expect(page.getByText("2,800 to 2,900 kcal")).toBeVisible();
  expect(await targets(db)).toHaveLength(2);
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("Next check-in")).toBeVisible();
  expect((await targets(db)).at(-1)).toMatchObject({ calories: 2900, carbs_g: 362 });
});

test("keeping everything needs no new target, and answers can be edited first", async ({ page }) => {
  const { db } = await signInAs(page, "checkin-keep", { sample: false });
  await logs(db, 199.2);
  await answer(page, "33");
  await expect(page.getByRole("button", { name: "Accept" })).toHaveCount(0);
  await expect(page.getByText("inside the planned 0.25 to 0.5%")).toBeVisible();
  await page.getByRole("button", { name: "Edit answers" }).click();
  const sheet = page.getByRole("dialog", { name: "Edit answers" });
  await sheet.getByRole("group", { name: "Any pain?" }).getByRole("button", { name: "Yes" }).click();
  await sheet.getByLabel(/Notes/).fill(`Left knee aches on squats. ${"A long note that keeps going about the week, sleep, travel and food. ".repeat(12)}${"verylongword".repeat(12)}`);
  await screenshot(page, "checkin-edit-answers", { fullPage: false });
  await sheet.getByRole("button", { name: "See the suggestion" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("Take a lighter week")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "checkin-keep-long-notes");
  await page.getByRole("button", { name: "Keep 2,650" }).click();
  await expect(page.getByText("Next check-in")).toBeVisible();
  expect(await targets(db)).toHaveLength(1);
  expect(await latest(db)).toMatchObject({ decision: "accepted", pain: true, suggestion: { rule: 2 } });
});

test("a first visit with no data", async ({ page }) => {
  const { db } = await signInAs(page, "checkin-empty", { sample: false });
  await page.goto("/physique/check-in");
  await expect(page.getByText("Nothing logged yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Log weight" })).toHaveAttribute("href", "/physique?log=weight");
  await screenshot(page, "checkin-empty");
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "checkin-empty-laptop");
  await page.setViewportSize({ width: 390, height: 844 });
  await answer(page, "33");
  await expect(page.getByText("Food was logged on 0 of 14 days")).toBeVisible();
  await screenshot(page, "checkin-too-few-logs");
  await page.getByRole("button", { name: "Keep 2,650" }).click();
  await expect(page.getByText("Next check-in")).toBeVisible();
  expect(await targets(db)).toHaveLength(1);
});

test("problems are said in plain words and keep what was typed", async ({ page }) => {
  const { db } = await signInAs(page, "checkin-error", { sample: false });
  await logs(db, 199.8);
  await page.goto("/physique/check-in");
  await page.getByLabel("Waist at the navel, inches").fill("330");
  await page.getByRole("button", { name: "See the suggestion" }).click();
  await expect(page.getByText("Waist needs to be a number of inches")).toBeVisible();
  await screenshot(page, "checkin-error");
  await page.getByLabel("Waist at the navel, inches").fill("33");
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "See the suggestion" }).click();
  await expect(page.getByText("Could not reach the app")).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByLabel("Waist at the navel, inches")).toHaveValue("33");
  await choosePhoto(page, "Add front photo", { name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
  await expect(page.getByText("could not be read as a picture")).toBeVisible();
  await page.goto("/physique/check-in/00000000-0000-0000-0000-000000000000");
  await expect(page.getByRole("heading", { name: "Past check-in", exact: true })).toHaveCount(0);
});

test("targets: edit by hand, lean enough and back", async ({ page }) => {
  const { db } = await signInAs(page, "checkin-targets");
  await page.goto("/physique/check-in");
  await page.getByRole("button", { name: "Edit targets" }).click();
  const sheet = page.getByRole("dialog", { name: "Edit targets" });
  await expect(sheet.getByText("add up to 2,640 kcal")).toBeVisible();
  await screenshot(page, "checkin-targets", { fullPage: false });
  await sheet.getByLabel("Calories, kcal").fill("3000");
  await sheet.getByRole("button", { name: "Save targets" }).click();
  await expect(sheet.getByText("Calories stay between 2,400 and 2,900 in this phase.")).toBeVisible();
  await screenshot(page, "checkin-targets-error", { fullPage: false });
  await sheet.getByLabel("Calories, kcal").fill("2600");
  await sheet.getByLabel("Water, oz").fill("110");
  await sheet.getByRole("button", { name: "Save targets" }).dblclick();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("2,600 kcal", { exact: true })).toBeVisible();
  expect(await targets(db)).toHaveLength(2);

  await page.getByRole("button", { name: "Lean enough" }).click();
  const lean = page.getByRole("dialog", { name: "Lean enough?" });
  await expect(lean).toContainText("Calories go from 2,600 to 2,900, and carbs from 300 to 375 g.");
  await screenshot(page, "checkin-lean-enough", { fullPage: false });
  await lean.getByRole("button", { name: "Not now" }).click();
  expect(await targets(db)).toHaveLength(2);
  await page.getByRole("button", { name: "Lean enough" }).click();
  await lean.getByRole("button", { name: "Yes, move" }).click();
  await expect(page.getByRole("button", { name: "Back to recomp" })).toBeVisible();
  const rows = await targets(db);
  expect(rows).toHaveLength(3);
  expect(rows[2]).toMatchObject({ start_date: SAMPLE_DAY, calories: 2900, carbs_g: 375, protein_g: 180, fat_g: 80, water_oz: 110, phase: "maintenance" });
  await answer(page, "33.5");
  await expect(page.getByText('You chose "Lean enough"')).toBeVisible();
});

test("photos are shrunk, cleaned, private, replaced and deleted", async ({ page }) => {
  const { db } = await signInAs(page, "checkin-photos", { sample: false });
  const userId = (await db.auth.getUser()).data.user!.id;
  const files = async (id: string) => (await db.storage.from("progress-photos").list(`${userId}/${id}`)).data!.map((f) => f.name);
  await page.goto("/physique/check-in");
  await expect(page.getByText("never sent to an AI")).toBeVisible();
  await page.getByLabel("Waist at the navel, inches").fill("33");
  await choosePhoto(page, "Add front photo", await plainPhoto(page, "#5a6a7a"));
  const tile = page.getByRole("button", { name: "Open front photo" });
  await expect(tile).toBeVisible();
  await expect(page.getByLabel("Waist at the navel, inches"), "typing survives a photo").toHaveValue("33");
  await expect.poll(() => tile.locator("img").evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1200, 1600]);
  const link = new URL((await tile.locator("img").getAttribute("src"))!);
  const token = JSON.parse(Buffer.from(link.searchParams.get("token")!.split(".")[1], "base64url").toString()) as { iat: number; exp: number };
  expect(token.exp - token.iat).toBe(60);

  const photo = (await db.from("progress_photos").select("*").single()).data!;
  expect(photo.storage_path).toMatch(new RegExp(`^${userId}/${photo.check_in_id}/front-[0-9a-f-]+\\.jpg$`));
  const saved = Buffer.from(await (await db.storage.from("progress-photos").download(photo.storage_path)).data!.arrayBuffer());
  expect(saved.includes("GPS-SAMPLE-LOCATION")).toBe(false);
  expect(saved.includes("Exif")).toBe(false);

  await tile.click();
  const sheet = page.getByRole("dialog", { name: "Front photo" });
  await expect(sheet.getByRole("img", { name: "Front photo" })).toBeVisible();
  await screenshot(page, "checkin-photo", { fullPage: false });
  await choosePhoto(page, "Replace", await plainPhoto(page, "#7a6a5a", 400, 300));
  await expect(sheet).toHaveCount(0);
  const replaced = (await db.from("progress_photos").select("*").single()).data!;
  expect(replaced.storage_path).not.toBe(photo.storage_path);
  expect(await files(photo.check_in_id)).toEqual([replaced.storage_path.split("/").pop()]);

  await tile.click();
  await sheet.getByRole("button", { name: "Delete", exact: true }).click();
  await sheet.getByRole("button", { name: "Delete photo" }).click();
  await expect(page.getByRole("button", { name: "Add front photo" })).toBeVisible();
  expect((await db.from("progress_photos").select("id")).data).toEqual([]);
  expect(await files(photo.check_in_id)).toEqual([]);
  expect((await db.from("check_ins").select("id")).data, "photos and answers share one check-in").toHaveLength(1);
});

test("copy for Claude holds the numbers and no photos", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { db } = await signInAs(page, "checkin-copy", { sample: false });
  await logs(db, 199.8);
  await answer(page, "33");
  await choosePhoto(page, "Add side photo", await plainPhoto(page, "#5a6a7a", 300, 400));
  await expect(page.getByRole("button", { name: "Open side photo" })).toBeVisible();
  await page.getByRole("button", { name: "Copy for Claude" }).click();
  await expect(page.getByText("Copied, without photos")).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("Average eaten: 2,640 kcal and 178 g protein a day");
  expect(text).toContain("The app's rule suggested: 2,650 to 2,500 kcal");
  expect(text).not.toMatch(/http|token|\.jpg|photo/i);
});
