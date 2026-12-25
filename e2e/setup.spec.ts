import { expect, test } from "@playwright/test";
import { signInAs } from "./test-user";

test("a signed-out visitor is sent to the sign-in page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});

test("a signed-in test user sees the test page", async ({ page }) => {
  const email = await signInAs(page, "setup-test");
  await expect(page.getByText(email)).toBeVisible();
  await page.screenshot({ path: "docs/screenshots/setup-check.png" });
});
