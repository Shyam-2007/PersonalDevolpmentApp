import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, laptop, screenshot, signInAs } from "./test-user";

test("a signed-out visitor is sent to the sign-in page from every address", async ({ page }) => {
  for (const path of ["/", "/physique/food", "/honors/board", "/assignments/123"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("a wrong password gets a plain message", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("nobody@example.test");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Could not sign in")).toBeVisible();
  await screenshot(page, "login-error");
});

test("the bars and sheets work on every page", async ({ page }) => {
  await signInAs(page, "shell");
  await page.goto("/philosophy");
  await page.getByRole("button", { name: "Log something" }).click();
  await expect(page.getByRole("dialog", { name: "Log something" })).toBeVisible();
  await screenshot(page, "log-sheet", { fullPage: false });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Goals", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Goals" }).getByRole("link")).toHaveCount(3);
  await screenshot(page, "goals-sheet", { fullPage: false });
  await page.getByRole("dialog").getByRole("link", { name: /Honors Club/ }).click();
  await expect(page).toHaveURL("/honors");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/physique");
  await page.getByRole("button", { name: "Friday" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL("/");

  await page.setViewportSize(laptop);
  for (const path of ["/", "/physique", "/assignments", "/honors", "/ai", "/philosophy"]) {
    await page.goto(path);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});
