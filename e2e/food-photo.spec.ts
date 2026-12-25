import { expect, test, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, laptop, SAMPLE_DAY, screenshot, signInAs } from "./test-user";

/** What the app should think the AI said. No test ever asks a real AI. */
const setAi = (page: Page, provider: "gemini" | "ollama" | null, answer: unknown) => page.context().addCookies([{
  name: "test-food-ai", domain: "127.0.0.1", path: "/",
  value: encodeURIComponent(JSON.stringify({ provider, answer: answer === null || typeof answer === "string" ? answer : JSON.stringify(answer) })),
}]);
const sheet = (page: Page) => page.getByRole("dialog");
const part = (page: Page, name: string) => screenshot(page, name, { fullPage: false });
const seen = (name: string, estimatedGrams: number, confidence = "high") => ({ name, estimatedGrams, confidence });

/** A drawn plate, made in the browser, so no real photo is in the project. */
async function choosePlate(page: Page) {
  const data = await page.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 1200, height: 800 });
    const g = c.getContext("2d")!;
    for (const [color, x, y, r] of [["#6b4a33", 600, 400, 2000], ["#f3efe6", 600, 400, 360], ["#d9a02f", 480, 360, 150], ["#ffffff", 730, 430, 160]] as const) {
      g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    return c.toDataURL("image/png").split(",")[1];
  });
  await sheet(page).getByLabel("Food photo").setInputFiles({ name: "plate.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") });
  await expect(sheet(page).getByAltText("Your food photo")).toBeVisible();
}
async function open(page: Page) {
  await page.goto("/physique/food");
  await page.getByRole("button", { name: "Photo", exact: true }).click();
}

test("the AI names the foods, Shyam corrects them, and the food list supplies the numbers", async ({ page }) => {
  const { db } = await signInAs(page, "photo", { sample: false });
  await setAi(page, "gemini", { foods: [seen("Idli", 100), seen("sambar", 200, "low"), seen("Grilled unicorn", 90)] });
  await open(page);
  await expect(sheet(page).getByText(/Google may use or review food photos/)).toBeVisible();
  await part(page, "food-photo-start");
  await choosePlate(page);
  await part(page, "food-photo-chosen");
  await sheet(page).getByRole("button", { name: "Find the foods" }).click();

  await expect(sheet(page).getByRole("listitem", { name: "Idli", exact: true })).toBeVisible();
  await expect(sheet(page).getByText("Not sure")).toHaveCount(1);
  await screenshot(page, "food-photo-check", { fullPage: false });
  expect((await db.from("food_logs").select("id")).data).toHaveLength(0);

  // A food without a match has to be picked or removed first.
  await sheet(page).getByRole("button", { name: "Add to Snack" }).click();
  await expect(sheet(page).getByText("Pick a food for Grilled unicorn, or remove it.")).toBeVisible();
  await part(page, "food-photo-unmatched");
  await sheet(page).getByRole("button", { name: "Remove Grilled unicorn" }).click();

  await sheet(page).getByRole("listitem", { name: "Idli", exact: true }).getByLabel("Grams").fill("150");
  await sheet(page).getByRole("button", { name: "1 tbsp" }).click();
  await sheet(page).getByRole("button", { name: "Add a food it missed" }).click();
  await sheet(page).getByLabel("Food name").fill("whole milk");
  await sheet(page).getByRole("region", { name: "Best matches first" }).getByRole("button", { name: "Whole milk" }).first().click();
  await sheet(page).getByRole("button", { name: "Dinner" }).click();
  await sheet(page).getByRole("button", { name: "Add to Dinner" }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByText("Added 4 foods to Dinner")).toBeVisible();

  const { data: logs } = await db.from("food_logs").select("*, foods(*)").eq("date", SAMPLE_DAY);
  expect(logs).toHaveLength(4);
  for (const log of logs!) {
    expect([log.meal, log.entry_method]).toEqual(["dinner", "photo"]);
    expect(log.kcal).toBe(Math.round(log.foods!.kcal * log.grams / 100));
  }
  expect(logs!.find((l) => l.food_name === "Idli")!.grams).toBe(150);
  expect(logs!.find((l) => l.food_name === "Olive or cooking oil")!.grams).toBe(13.6);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await db.from("food_logs").select("id")).data?.length).toBe(0);
});

test("when the AI fails, sees nothing or is off, search still works", async ({ page }) => {
  const { db } = await signInAs(page, "photo-fail", { sample: false });
  await setAi(page, "ollama", null);
  await open(page);
  await expect(sheet(page).getByText(/Ollama on your own computer/)).toBeVisible();
  await choosePlate(page);
  await sheet(page).getByRole("button", { name: "Find the foods" }).click();
  await expect(sheet(page).getByText("The AI did not answer. Try again, or use search.")).toBeVisible();
  await part(page, "food-photo-failed");
  await setAi(page, "ollama", "I think this is soup");
  await sheet(page).getByRole("button", { name: "Find the foods" }).click();
  await expect(sheet(page).getByText("The AI did not answer. Try again, or use search.")).toBeVisible();
  await setAi(page, "ollama", { foods: [] });
  await sheet(page).getByRole("button", { name: "Find the foods" }).click();
  await expect(sheet(page).getByText(/No food was found in that photo/)).toBeVisible();
  await sheet(page).getByRole("button", { name: "Search instead" }).click();
  await expect(sheet(page).getByLabel("Food name")).toBeVisible();
  expect((await db.from("food_logs").select("id")).data).toHaveLength(0);

  await setAi(page, null, null);
  await open(page);
  await expect(sheet(page).getByText(/Food photos are turned off/)).toBeVisible();
  await part(page, "food-photo-off");
  await sheet(page).getByRole("button", { name: "Search foods" }).click();
  await expect(sheet(page).getByLabel("Food name")).toBeVisible();
});

test("a file that is no photo is refused, and long names fit", async ({ page }) => {
  await signInAs(page, "photo-long", { sample: false });
  await setAi(page, "gemini", { foods: [seen("Extraordinarily overcomplicated uncharacteristically decorated chicken casserole", 4999, "low"), seen("Idli", 5000)] });
  await open(page);
  await sheet(page).getByLabel("Food photo").setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") });
  await expect(sheet(page).getByText("That file could not be opened as a photo. Try another one.")).toBeVisible();
  await choosePlate(page);
  await sheet(page).getByRole("button", { name: "Find the foods" }).click();
  await expect(sheet(page).getByText("Not sure")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await part(page, "food-photo-long");
  await page.setViewportSize(laptop);
  await expectNoSidewaysScroll(page);
  await part(page, "food-photo-laptop");
});
