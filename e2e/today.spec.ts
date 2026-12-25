import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot, signInAs } from "./test-user";

test("every number comes from saved logs and changes straight away", async ({ page }) => {
  const { db } = await signInAs(page, "today");
  await page.goto("/physique");
  await expect(page.getByText("1,767 eaten")).toBeVisible();
  await expect(page.getByText("883", { exact: true })).toBeVisible();
  await expect(page.getByText("116 g", { exact: true })).toBeVisible();
  await screenshot(page, "today-main");

  await page.getByRole("button", { name: "Add 8 oz of water", exact: true }).click();
  await page.getByRole("button", { name: "Add 8 oz of water", exact: true }).click();
  await expect(page.getByText("72 oz", { exact: true })).toBeVisible();
  await expect.poll(async () => (await db.from("water_logs").select("id").eq("date", SAMPLE_DAY)).data?.length).toBe(9);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("64 oz", { exact: true })).toBeVisible();
  await expect.poll(async () => (await db.from("water_logs").select("id").eq("date", SAMPLE_DAY)).data?.length).toBe(8);

  await db.from("food_logs").insert({ date: SAMPLE_DAY, meal: "dinner", food_name: "Large dinner", grams: 900, kcal: 1200, protein: 80, carbs: 110, fat: 45 });
  await page.reload();
  await expect(page.getByText("Calories over")).toBeVisible();
  await expect(page.getByText("317", { exact: true })).toBeVisible();
  await screenshot(page, "today-over");
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "today-laptop");
});

test("weight and water open from the log sheet", async ({ page }) => {
  const { db } = await signInAs(page, "today-log", { sample: false });
  await page.goto("/physique");
  await expect(page.getByText("Not logged yet")).toBeVisible();
  await screenshot(page, "today-empty");
  await page.goto("/");
  await page.getByRole("button", { name: "Log something" }).click();
  await page.getByRole("link", { name: "Weight" }).click();
  await page.getByLabel("Pounds").fill("20");
  await page.getByRole("button", { name: "Save weight" }).click();
  await expect(page.getByText("Enter a weight between 50 and 700 lb.")).toBeVisible();
  await screenshot(page, "today-weight-error", { fullPage: false });
  await page.getByLabel("Pounds").fill("174.4");
  await page.getByRole("button", { name: "Save weight" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/physique");
  await expect(page.getByText("174.4 lb")).toBeVisible();
  expect((await db.from("body_weights").select("date, weight")).data).toEqual([{ date: SAMPLE_DAY, weight: 174.4 }]);
  await page.goto("/physique?log=water");
  await page.getByRole("dialog").getByRole("button", { name: "24 oz" }).click();
  await expect(page.getByText("76 oz to go")).toBeVisible();
});

test("Start opens the next workout", async ({ page }) => {
  await signInAs(page, "today-start");
  await page.goto("/physique");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page).toHaveURL("/physique/workout");
  await page.goto("/physique");
  await expect(page.getByRole("link", { name: "Continue" })).toBeVisible();
});
