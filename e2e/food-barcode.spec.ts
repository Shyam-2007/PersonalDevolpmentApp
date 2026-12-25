import { expect, test, type Page } from "@playwright/test";
import { screenshot, signInAs } from "./test-user";

const code = "4006381333931";
const sheet = (page: Page) => page.getByRole("dialog");
const part = (page: Page, name: string) => screenshot(page, name, { fullPage: false });

/** What the app should think Open Food Facts said. The real service is never asked in tests. */
async function setAnswer(page: Page, answer: unknown) {
  await page.context().addCookies([{ name: "test-product", value: encodeURIComponent(JSON.stringify(answer)), domain: "127.0.0.1", path: "/" }]);
}
const oatBar = {
  status: 1, code,
  product: { code, product_name: "Oat bar", brands: "Made Up Foods", serving_quantity: 40, serving_quantity_unit: "g", nutriments: { "energy-kcal_100g": 410, proteins_100g: 10, carbohydrates_100g: 60 } },
};
async function openBarcode(page: Page) {
  await page.goto("/physique/food");
  await page.getByRole("button", { name: "Barcode", exact: true }).click();
}
/** Makes the camera fail the way a browser does. */
const breakCamera = (page: Page, name: string) => page.addInitScript((errorName) => {
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: () => Promise.reject(new DOMException("", errorName)) } });
}, name);

test("a typed barcode is checked, corrected, saved and remembered", async ({ page }) => {
  await breakCamera(page, "NotFoundError");
  const { db } = await signInAs(page, "food-barcode", { sample: false });
  await setAnswer(page, oatBar);
  await openBarcode(page);
  await expect(sheet(page).getByText(/No camera found/)).toBeVisible();
  await part(page, "food-barcode-no-camera");
  await sheet(page).getByLabel("Barcode number").fill("4006381333932");
  await sheet(page).getByRole("button", { name: "Look it up" }).click();
  await expect(sheet(page).getByText(/That number does not look right/)).toBeVisible();
  await sheet(page).getByLabel("Barcode number").fill(code);
  await sheet(page).getByRole("button", { name: "Look it up" }).click();
  await expect(sheet(page).getByLabel("Name")).toHaveValue("Oat bar, Made Up Foods");
  await expect(sheet(page).getByText(/Some numbers were missing/)).toBeVisible();
  await part(page, "food-barcode-check");
  expect((await db.from("foods").select("id").not("owner_id", "is", null)).data).toEqual([]);
  await sheet(page).getByRole("button", { name: "Save and pick a portion" }).click();
  await expect(sheet(page).getByText(/Fill in calories/)).toBeVisible();
  await sheet(page).getByLabel("Fat (g)").fill("12.5");
  await sheet(page).getByRole("button", { name: "Save and pick a portion" }).click();
  await expect(sheet(page).getByLabel("Nutrition for this portion")).toContainText("164 kcal");
  await sheet(page).getByRole("button", { name: "Add to Snack" }).click();
  await expect(page.getByRole("region", { name: "Snack" })).toContainText("Oat bar, Made Up Foods");
  expect((await db.from("food_logs").select("entry_method, kcal, fat")).data).toEqual([{ entry_method: "barcode", kcal: 164, fat: 5 }]);

  // The second time it comes from own foods, even if Open Food Facts has nothing.
  await setAnswer(page, { status: 0 });
  await openBarcode(page);
  await sheet(page).getByLabel("Barcode number").fill(code);
  await sheet(page).getByRole("button", { name: "Look it up" }).click();
  await expect(sheet(page).getByLabel("How many (serving)")).toHaveValue("1");
});

test("a product that is not found, no answer and no connection each say what to do", async ({ page }) => {
  await breakCamera(page, "NotAllowedError");
  await signInAs(page, "food-barcode-miss", { sample: false });
  await openBarcode(page);
  await expect(sheet(page).getByText(/The camera is not allowed/)).toBeVisible();
  await sheet(page).getByLabel("Barcode number").fill(code);
  await sheet(page).getByRole("button", { name: "Look it up" }).click();
  await expect(sheet(page).getByText(/Open Food Facts did not answer/)).toBeVisible();
  await setAnswer(page, { status: 0 });
  await sheet(page).getByRole("button", { name: "Look it up" }).click();
  await expect(sheet(page).getByText(`No product found for ${code}`, { exact: false })).toBeVisible();
  await part(page, "food-barcode-not-found");
  await page.context().setOffline(true);
  await sheet(page).getByRole("button", { name: "Look it up" }).click();
  await expect(sheet(page).getByText(/Could not reach the app/)).toBeVisible();
  await page.context().setOffline(false);
  await sheet(page).getByRole("button", { name: "Create a food" }).click();
  await expect(sheet(page).getByLabel("Name")).toHaveValue("");
});

test("the camera reads a barcode", async ({ page }) => {
  // A drawn barcode plays the part of the camera.
  await page.addInitScript((digits) => {
    const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
    const flip = (s: string) => [...s].map((b) => (b === "1" ? "0" : "1")).join("");
    const parity = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"][Number(digits[0])];
    const left = [...digits.slice(1, 7)].map((d, i) => (parity[i] === "L" ? L[Number(d)] : [...flip(L[Number(d)])].reverse().join(""))).join("");
    const bars = `101${left}01010${[...digits.slice(7)].map((d) => flip(L[Number(d)])).join("")}101`;
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 640; canvas.height = 480;
      const draw = () => {
        const c = canvas.getContext("2d")!;
        c.fillStyle = "#8a7f72"; c.fillRect(0, 0, 640, 480);
        c.fillStyle = "white"; c.fillRect(90, 90, 460, 300);
        c.fillStyle = "black";
        // Only the empty label first, so the picture of the scanner can be taken.
        if ((window as { showBarcode?: boolean }).showBarcode) [...bars].forEach((b, i) => { if (b === "1") c.fillRect(130 + i * 4, 120, 4, 240); });
      };
      draw();
      setInterval(draw, 50);
      return canvas.captureStream(20);
    } } });
  }, code);
  await signInAs(page, "food-scan", { sample: false });
  await setAnswer(page, oatBar);
  await openBarcode(page);
  await expect(sheet(page).getByText("Hold the barcode inside the frame.")).toBeVisible({ timeout: 20_000 });
  await part(page, "food-barcode");
  await page.evaluate(() => { (window as { showBarcode?: boolean }).showBarcode = true; });
  await expect(sheet(page).getByLabel("Name")).toHaveValue("Oat bar, Made Up Foods", { timeout: 20_000 });
});
