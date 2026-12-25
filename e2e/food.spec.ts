import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/db/types";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot, setNow, signInAs } from "./test-user";

type Db = SupabaseClient<Database>;
type Meal = Database["public"]["Enums"]["meal"];
const sheet = (page: Page) => page.getByRole("dialog");
const card = (page: Page, meal: string) => page.getByRole("region", { name: meal, exact: true });
const part = (page: Page, name: string) => screenshot(page, name, { fullPage: false });

/** Logs foods from the shared list straight into the database. */
async function log(db: Db, meal: Meal, foods: [string, number][], date = SAMPLE_DAY) {
  for (const [name, grams] of foods) {
    const { data: food } = await db.from("foods").select("*").is("owner_id", null).eq("name", name).single().throwOnError();
    const of = (n: number, scale: number) => Math.round((n * grams * scale) / 100) / scale;
    await db.from("food_logs").insert({
      date, meal, food_id: food!.id, food_name: name, grams, kcal: of(food!.kcal, 1), protein: of(food!.protein, 10), carbs: of(food!.carbs, 10), fat: of(food!.fat, 10),
    }).throwOnError();
  }
}
/** Full-page picture with the window as tall as the page, so the fixed bar sits at the end as in the mockup. */
async function whole(page: Page, name: string) {
  const size = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ ...size, height: Math.max(size.height, height) });
  await screenshot(page, name);
  await page.setViewportSize(size);
}
const breakfast: [string, number][] = [["Idli", 100], ["Sambar", 257], ["Whole milk", 244], ["Protein powder, whey", 32]];

async function pick(page: Page, words: string, name: string) {
  await sheet(page).getByLabel("Food name").fill(words);
  await sheet(page).getByRole("region", { name: "Best matches first" }).getByRole("button", { name }).first().click();
  await expect(sheet(page).getByText(name, { exact: true })).toBeVisible();
}

test("the main screen shows the day, and works on a laptop", async ({ page }) => {
  const { db } = await signInAs(page, "food");
  await db.from("food_logs").delete().eq("date", SAMPLE_DAY).eq("meal", "breakfast").throwOnError();
  await log(db, "breakfast", breakfast);
  await page.goto("/physique/food");
  // 656 for breakfast, 850 for lunch and 349 for the snack.
  await expect(page.getByText("1,855 of 2,650 kcal, 122 g protein")).toBeVisible();
  await expect(card(page, "Breakfast").getByText("4 idlis")).toBeVisible();
  await expect(card(page, "Dinner")).toContainText("About 58 g of protein to go");
  for (const name of ["Search", "Photo", "Barcode", "Saved"]) await expect(page.getByRole("button", { name, exact: true })).toHaveCount(1);
  await whole(page, "food-main");
  // Without scripts the browser keeps the loading shapes that the server sends first.
  const plain = await page.context().browser()!.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: page.viewportSize()!, deviceScaleFactor: 2, baseURL: new URL(page.url()).origin });
  const loading = await plain.newPage();
  await loading.goto("/physique/food");
  await expect(loading.getByText("Loading", { exact: true })).toBeAttached();
  await loading.screenshot({ path: "docs/screenshots/food-loading.png", animations: "disabled" });
  await plain.close();
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await screenshot(page, "food-laptop");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(sheet(page).getByRole("region", { name: "Recent" })).toBeVisible();
  await part(page, "food-laptop-search");
});

test("a four-item breakfast is logged from search and its totals match the food list", async ({ page }) => {
  const { db } = await signInAs(page, "food-breakfast", { sample: false });
  await page.goto("/physique/food");
  await expect(page.getByText("0 of 2,650 kcal, 0 g protein")).toBeVisible();
  await whole(page, "food-empty");

  // The + in the bar opens the choices, and closing them drops the address.
  await page.getByRole("link", { name: "Add food" }).click();
  await expect(page).toHaveURL("/physique/food?add=1");
  // Close, then the four ways to add.
  await expect(sheet(page).getByRole("button")).toHaveCount(5);
  for (const name of [/^Search/, /^Photo/, /^Barcode/, /^Saved meals/]) await expect(sheet(page).getByRole("button", { name })).toHaveCount(1);
  await part(page, "food-add");
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL("/physique/food");
  await page.getByRole("link", { name: "Add food" }).click();
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Add to Breakfast" }).click();
  await sheet(page).getByRole("button", { name: /^Search/ }).click();
  await pick(page, "idli", "Idli");
  await sheet(page).getByLabel("How many (idli)").fill("4");
  await expect(sheet(page).getByLabel("Nutrition for this portion")).toContainText("138 kcal");
  await part(page, "food-portion");
  // Switching keeps the amount.
  await sheet(page).getByRole("button", { name: "Grams" }).click();
  await expect(sheet(page).getByLabel("How many grams")).toHaveValue("100");
  await sheet(page).getByRole("button", { name: "Add to Breakfast" }).click();
  await expect(sheet(page).getByText("Added Idli, 138 kcal, to Breakfast")).toBeVisible();

  await pick(page, "sambar", "Sambar");
  await sheet(page).getByRole("button", { name: "Add to Breakfast" }).click();
  await expect(sheet(page).getByText(/Added Sambar/)).toBeVisible();
  await pick(page, "milk whole", "Whole milk");
  await sheet(page).getByRole("button", { name: "Add to Breakfast" }).click();
  await expect(sheet(page).getByText(/Added Whole milk/)).toBeVisible();
  await sheet(page).getByLabel("Food name").fill("whey");
  await expect(sheet(page).getByRole("button", { name: /whey/i }).first()).toContainText("Protein powder, whey");
  await part(page, "food-search");
  await pick(page, "whey", "Protein powder, whey");
  await sheet(page).getByRole("button", { name: "Add to Breakfast" }).click();
  await sheet(page).getByRole("button", { name: "Done" }).click();

  await expect(card(page, "Breakfast").getByRole("listitem")).toHaveCount(4);
  await expect(card(page, "Breakfast").getByRole("heading")).toContainText("656 kcal, 45 g protein");
  await expect(page.getByText("656 of 2,650 kcal, 45 g protein")).toBeVisible();
  const { data } = await db.from("food_logs").select("date, meal, kcal, entry_method").throwOnError();
  expect(data!.reduce((sum, r) => sum + r.kcal, 0)).toBe(138 + 249 + 149 + 120);
  expect(data!.every((r) => r.date === SAMPLE_DAY && r.meal === "breakfast" && r.entry_method === "search")).toBe(true);
});

test("a logged food can be changed, moved, deleted and brought back", async ({ page }) => {
  const { db } = await signInAs(page, "food-edit", { sample: false });
  await log(db, "breakfast", breakfast.slice(0, 2));
  await page.goto("/physique/food");
  await card(page, "Breakfast").getByRole("button", { name: /Idli/ }).click();
  await expect(sheet(page).getByLabel("How many (idli)")).toHaveValue("4");
  await sheet(page).getByLabel("How many (idli)").fill("0");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(sheet(page).getByText("Enter a portion above 0.")).toBeVisible();
  await sheet(page).getByLabel("How many (idli)").fill("6");
  await sheet(page).getByRole("button", { name: "Lunch" }).click();
  await part(page, "food-edit");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(card(page, "Lunch")).toContainText("6 idlis");
  await expect(card(page, "Lunch").getByRole("heading")).toContainText("206 kcal");

  await card(page, "Lunch").getByRole("button", { name: /Idli/ }).click();
  await sheet(page).getByRole("button", { name: "Delete" }).click();
  await expect(card(page, "Lunch")).toContainText("Nothing logged");
  await part(page, "food-undo");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card(page, "Lunch")).toContainText("6 idlis");
  await expect(page.getByText("455 of 2,650 kcal")).toBeVisible();

  // Typing and then closing asks first.
  await card(page, "Lunch").getByRole("button", { name: /Idli/ }).click();
  await sheet(page).getByLabel("How many (idli)").fill("9");
  await page.keyboard.press("Escape");
  await expect(sheet(page).getByText("Throw away what you typed?")).toBeVisible();
  await sheet(page).getByRole("button", { name: "Throw away" }).click();
  await expect(card(page, "Lunch")).toContainText("6 idlis");
});

test("past days open, and food is added to the day shown", async ({ page }) => {
  const { db } = await signInAs(page, "food-past");
  await page.goto("/physique/food");
  await expect(page.getByRole("link", { name: "Day after" })).toHaveCount(0);
  await page.getByRole("link", { name: "Day before" }).click();
  await expect(page).toHaveURL("/physique/food?date=2027-02-11");
  await expect(page.getByLabel("Showing Thu, Feb 11")).toHaveValue("2027-02-11");
  await whole(page, "food-past-day");
  await page.getByRole("button", { name: "Add to Snack" }).click();
  await sheet(page).getByRole("button", { name: /^Search/ }).click();
  await expect(sheet(page).getByText("For Thu, Feb 11")).toBeVisible();
  await pick(page, "banana", "Banana");
  await sheet(page).getByRole("button", { name: "Add to Snack" }).click();
  await sheet(page).getByRole("button", { name: "Done" }).click();
  await expect(card(page, "Snack")).toContainText("1 medium");
  const { data } = await db.from("food_logs").select("date").eq("food_name", "Banana").order("date").throwOnError();
  // The one just added, and the sample's own banana, which stays on its day.
  expect(data).toEqual([{ date: "2027-02-11" }, { date: "2027-02-12" }]);
  await page.getByLabel("Showing Thu, Feb 11").fill("2027-02-03");
  await expect(page).toHaveURL("/physique/food?date=2027-02-03");
  await expect(page.getByText("Nothing logged this day")).toBeVisible();
  await page.goto("/physique/food?date=2030-01-01");
  await expect(page.getByRole("link", { name: "Day after" })).toHaveCount(0);
});

test("a page left open past midnight logs to the new day", async ({ page }) => {
  const { db } = await signInAs(page, "food-midnight", { sample: false, now: "2027-02-13T07:50:00Z" });
  await page.goto("/physique/food");
  await page.getByRole("button", { name: "Add to Dinner" }).click();
  await sheet(page).getByRole("button", { name: /^Search/ }).click();
  await pick(page, "banana", "Banana");
  await setNow(page, "2027-02-13T08:10:00Z");
  await sheet(page).getByRole("button", { name: "Add to Dinner" }).click();
  await expect.poll(async () => (await db.from("food_logs").select("date")).data).toEqual([{ date: "2027-02-13" }]);
});

test("a saved meal is made from a logged one, then logged in one tap, edited and deleted", async ({ page }) => {
  const { db } = await signInAs(page, "food-saved", { sample: false });
  await log(db, "breakfast", breakfast, "2027-02-11");
  await page.goto("/physique/food");
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(sheet(page).getByText(/No saved meals yet/)).toBeVisible();
  await page.goto("/physique/food?date=2027-02-11");
  await page.getByRole("button", { name: "Save as a meal" }).click();
  await sheet(page).getByRole("button", { name: "Save meal" }).click();
  await expect(sheet(page).getByText("Give the meal a name.")).toBeVisible();
  await sheet(page).getByLabel("Meal name").fill("Idli breakfast");
  await sheet(page).getByRole("button", { name: "Save meal" }).click();
  await expect(sheet(page)).toHaveCount(0);

  await page.goto("/physique/food");
  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(sheet(page).getByText("4 foods, 656 kcal, 45 g protein")).toBeVisible();
  await part(page, "food-saved-meals");
  await sheet(page).getByRole("button", { name: "Log Idli breakfast" }).click();
  await expect(card(page, "Snack").getByRole("heading")).toContainText("656 kcal, 45 g protein");
  await expect(page.getByText("656 of 2,650 kcal, 45 g protein")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card(page, "Snack")).toContainText("Nothing logged");

  await page.getByRole("button", { name: "Saved", exact: true }).click();
  await sheet(page).getByRole("button", { name: "Edit Idli breakfast" }).click();
  await sheet(page).getByLabel("Meal name").fill("Small breakfast");
  await sheet(page).getByLabel("Grams of Idli").fill("50");
  await sheet(page).getByRole("button", { name: "Remove Sambar" }).click();
  await sheet(page).getByRole("button", { name: "Add a food" }).click();
  await sheet(page).getByLabel("Food name").fill("banana");
  await sheet(page).getByRole("button", { name: /^Banana 1 medium/ }).click();
  await part(page, "food-saved-edit");
  await sheet(page).getByRole("button", { name: "Save meal" }).click();
  // 69 + 149 + 120 + 105
  await expect(sheet(page).getByText("4 foods, 443 kcal")).toBeVisible();
  await sheet(page).getByRole("button", { name: "Edit Small breakfast" }).click();
  await sheet(page).getByRole("button", { name: "Delete saved meal" }).click();
  await sheet(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(sheet(page).getByText(/No saved meals yet/)).toBeVisible();
});

test("own foods can be made, found, changed and deleted", async ({ page }) => {
  const { db } = await signInAs(page, "food-own", { sample: false });
  await page.goto("/physique/food?add=1");
  await sheet(page).getByRole("button", { name: /^Search/ }).click();
  await sheet(page).getByLabel("Food name").fill("zzgranola");
  await expect(sheet(page).getByText(/Nothing found for/)).toBeVisible();
  await part(page, "food-search-nothing");
  await sheet(page).getByRole("button", { name: "Create a food" }).click();
  await expect(sheet(page).getByLabel("Name")).toHaveValue("zzgranola");
  await sheet(page).getByLabel("Name").fill("Homemade granola");
  await sheet(page).getByLabel("One serving is a").fill("cup");
  await sheet(page).getByRole("button", { name: "Save and pick a portion" }).click();
  await expect(sheet(page).getByText("Say how many grams one serving weighs.")).toBeVisible();
  await sheet(page).getByLabel("Grams in one").fill("60");
  await sheet(page).getByLabel("Calories").fill("270");
  await sheet(page).getByLabel("Protein (g)").fill("7");
  await sheet(page).getByLabel("Carbs (g)").fill("38");
  await sheet(page).getByLabel("Fat (g)").fill("10");
  await part(page, "food-new");
  await sheet(page).getByRole("button", { name: "Per 100 g" }).click();
  await expect(sheet(page).getByLabel("Calories")).toHaveValue("450");
  await sheet(page).getByRole("button", { name: "Save and pick a portion" }).click();
  await expect(sheet(page).getByLabel("Nutrition for this portion")).toContainText("270 kcal");
  await sheet(page).getByRole("button", { name: "Add to Snack" }).click();
  await expect(sheet(page).getByText(/Added Homemade granola/)).toBeVisible();

  await pick(page, "granola homemade", "Homemade granola");
  await sheet(page).getByRole("button", { name: "Edit food" }).click();
  await sheet(page).getByLabel("Calories").fill("300");
  await sheet(page).getByRole("button", { name: "Save food" }).click();
  await expect(sheet(page).getByLabel("Nutrition for this portion")).toContainText("300 kcal");
  await sheet(page).getByRole("button", { name: "Edit food" }).click();
  await sheet(page).getByRole("button", { name: "Delete food" }).click();
  await sheet(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(sheet(page).getByRole("region", { name: "Your foods" })).toHaveCount(0);
  // The delete is saved on the server, so wait for it before leaving.
  await expect.poll(async () => (await db.from("foods").select("id").not("owner_id", "is", null)).data).toEqual([]);
  await page.keyboard.press("Escape");
  // The day keeps the numbers it was logged with.
  await expect(card(page, "Snack")).toContainText("Homemade granola");
  await expect(card(page, "Snack").getByRole("heading")).toContainText("270 kcal");
  expect((await db.from("foods").select("id").not("owner_id", "is", null)).data).toEqual([]);
});

test("long names and large numbers fit", async ({ page }) => {
  const { db } = await signInAs(page, "food-long", { sample: false });
  const long = "Extra long homemade chickpea, spinach and roasted sweet potato curry with coconut milk (Chana palak shakarkandi)";
  const { data: food } = await db.from("foods").insert({
    owner_id: (await db.auth.getUser()).data.user!.id, name: long, unit: "large serving bowl", unit_grams: 1250, kcal: 412.5, protein: 24.4, carbs: 50, fat: 20,
  }).select("id").single().throwOnError();
  await db.from("food_logs").insert((["breakfast", "lunch"] as const).map((meal) => ({
    date: SAMPLE_DAY, meal, food_id: food!.id, food_name: meal === "lunch" ? "Unbreakable".repeat(8) : long, grams: 3750, kcal: 15469, protein: 915, carbs: 1875, fat: 750,
  }))).throwOnError();
  await page.goto("/physique/food");
  await page.getByRole("button", { name: /^Lunch/ }).click();
  await expect(page.getByText("30,938 of 2,650 kcal, 1,830 g protein")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await whole(page, "food-long");
  await card(page, "Breakfast").getByRole("listitem").getByRole("button").click();
  await part(page, "food-long-portion");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(sheet(page).getByText("Yours").first()).toBeVisible();
  await part(page, "food-long-search");
});

test("a lost connection shows a plain message and keeps what was typed", async ({ page }) => {
  await signInAs(page, "food-offline", { sample: false });
  await page.goto("/physique/food");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await pick(page, "banana", "Banana");
  await sheet(page).getByLabel("How many (medium)").fill("2");
  await page.context().setOffline(true);
  await sheet(page).getByRole("button", { name: "Add to Snack" }).click();
  await expect(sheet(page).getByText(/Could not reach the app/)).toBeVisible();
  await expect(sheet(page).getByLabel("How many (medium)")).toHaveValue("2");
  await part(page, "food-error");
  await page.context().setOffline(false);
  await sheet(page).getByRole("button", { name: "Add to Snack" }).click();
  await expect(sheet(page).getByText(/Added Banana/)).toBeVisible();
});
