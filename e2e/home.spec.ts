import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot, setNow, signInAs } from "./test-user";

test("Home shows the saved logs, like the mockup", async ({ page }) => {
  const { db } = await signInAs(page, "home");
  await expect(page.getByText("1h 30m")).toBeVisible();
  await expect(page.getByText("1 of 4 steps done. Finish by 10 PM.")).toBeVisible();
  await expect(page.getByText("67%")).toBeVisible();
  await expect(page.getByText("203 g", { exact: true })).toBeVisible();
  await expect(page.getByText("7h 45m")).toBeVisible();
  await expect(page.getByText("140 min", { exact: true })).toBeVisible();
  await screenshot(page, "home-main");

  await page.getByRole("button", { name: "Monday, 140 min" }).click();
  await expect(page.getByText("Monday, 140 min")).toBeVisible();
  await page.getByRole("slider", { name: "Weight on a day" }).press("ArrowLeft");
  await expect(page.getByText(/^Thu, Feb 11: average/)).toBeVisible();

  // A tick here is the same tick on Assignments.
  await page.getByRole("checkbox", { name: "Review chapter 4" }).click();
  // The plan spreads again after a tick (section 9, rule 5), and tomorrow's 30-minute quiz step still fits in today's 150 minutes.
  await expect(page.getByText("2 of 5 steps done. Finish by 10 PM.")).toBeVisible();
  await expect(page.getByText("1h 35m")).toBeVisible();
  await page.goto("/assignments");
  await expect(page.getByRole("checkbox", { name: "Review chapter 4" })).toBeChecked();

  await page.goto("/");
  await page.getByRole("button", { name: "Add 8 oz of water" }).click();
  await expect(page.getByText("64 oz", { exact: true })).toBeVisible();
  await expect.poll(async () => (await db.from("water_logs").select("id").eq("date", SAMPLE_DAY)).data?.length).toBe(8);

  await page.setViewportSize(laptop);
  await page.reload();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "home-laptop");
});

test("an account with no data says what to log first and draws no graphs", async ({ page }) => {
  await signInAs(page, "home-empty", { sample: false });
  await expect(page.getByRole("link", { name: "Weigh in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open classes" }).first()).toBeVisible();
  await expect(page.locator("figure")).toHaveCount(0);
  await screenshot(page, "home-empty");
});

test("over target, a full day, a warning and long names", async ({ page }) => {
  const { db } = await signInAs(page, "home-long");
  await db.from("food_logs").insert({ date: SAMPLE_DAY, meal: "dinner", food_name: "Feast", grams: 2000, kcal: 11_000, protein: 400, carbs: 1200, fat: 510 }).throwOnError();
  await db.from("water_logs").insert({ date: SAMPLE_DAY, ounces: 180 }).throwOnError();
  const { data } = await db.from("assignments").insert({
    title: "Interdisciplinary counterrevolutionary historiography presentation", course: "History", due_date: SAMPLE_DAY,
  }).select("id").single().throwOnError();
  await db.from("assignment_steps").insert({ assignment_id: data.id, position: 0, title: "Write the whole presentation with every one of its speaker notes", minutes: 300 }).throwOnError();
  await db.from("templates").update({ name: "Chest, back and everything else on a Thursday" }).eq("name", "Chest Back").throwOnError();
  await page.reload();
  await expect(page.getByText(/300 minutes don’t fit/)).toBeVisible();
  await expect(page.getByText("10,117 over")).toBeVisible();
  await expect(page.getByText("1,103 g over")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await screenshot(page, "home-over-and-long");
});

test("the morning question takes the last times with one tap", async ({ page }) => {
  const { db } = await signInAs(page, "home-sleep", { now: "2027-02-13T16:30:00Z" });
  await expect(page.getByText("How did you sleep?")).toBeVisible();
  await screenshot(page, "home-morning");
  await page.getByRole("button", { name: "Save sleep" }).click();
  await expect(page.getByText("How did you sleep?")).toHaveCount(0);
  const saved = await db.from("sleep_logs").select("asleep_at, awake_at").eq("wake_date", "2027-02-13").single();
  expect(Date.parse(saved.data!.asleep_at)).toBe(Date.parse("2027-02-13T06:45:00Z"));

  // A sleep that starts after midnight, and a wake time still ahead.
  await setNow(page, "2027-02-14T20:00:00Z");
  await page.goto("/?log=sleep");
  const sheet = page.getByRole("dialog", { name: "Sleep" });
  await sheet.getByLabel("Asleep").fill("04:00");
  await sheet.getByLabel("Awake").fill("13:00");
  await sheet.getByRole("button", { name: "Save sleep" }).click();
  await expect(sheet.getByText("The wake time has not happened yet.")).toBeVisible();
  await screenshot(page, "home-sleep-error", { fullPage: false });
  await sheet.getByLabel("Awake").fill("11:00");
  await sheet.getByRole("button", { name: "Save sleep" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/");
  await expect(page.locator("#sleep").getByText("7h", { exact: true })).toBeVisible();
});

test("sleep before February 1 is logged without a goal", async ({ page }) => {
  await signInAs(page, "home-nogoal", { sample: false, now: "2027-01-20T20:00:00Z" });
  await page.goto("/?log=sleep");
  await page.getByRole("dialog").getByRole("button", { name: "Save sleep" }).click();
  await expect(page.getByText("7-day average 8h.")).toBeVisible();
  await expect(page.getByText(/Shaded area/)).toHaveCount(0);
});

test("the export holds the saved data, and signing out locks everything", async ({ page }) => {
  await signInAs(page, "home-export");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download my data" }).click()]);
  expect(download.suggestedFilename()).toBe(`personal-development-${SAMPLE_DAY}.json`);
  const data = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(data.books).toHaveLength(4);
  expect(data.food_logs.length).toBeGreaterThan(90);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/export");
  await expect(page).toHaveURL("/login");
});
