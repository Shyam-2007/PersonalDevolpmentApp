import { expect, test } from "@playwright/test";
import { screenshot, signInAs } from "./test-user";

// These need a site started with another CANVAS_FEED_URL, so the normal run skips them. To run one:
//   CANVAS_FEED_URL= npm run dev -- --port 3104                                   then  CANVAS_CASE=empty …
//   CANVAS_FEED_URL=http://127.0.0.1:1/private-token.ics npm run dev -- --port 3104   then  CANVAS_CASE=broken …
//   … PORT=3104 REUSE_SERVER=1 npm run screenshot -- e2e/assignments-canvas-off.spec.ts
const which = process.env.CANVAS_CASE;

test("without a Canvas link the page explains what to do", async ({ page }) => {
  test.skip(which !== "empty", "Needs a site without CANVAS_FEED_URL");
  await signInAs(page, "classes", { sample: false });
  await page.goto("/assignments");
  await expect(page.getByText("Canvas is not connected yet")).toBeVisible();
  await expect(page.getByText("Add your Canvas calendar link to the app’s settings file.")).toBeVisible();
  await screenshot(page, "assignments-first-visit");
  await page.getByRole("button", { name: "Check Canvas now" }).click();
  await expect(page.getByText("Canvas is not connected yet.", { exact: true })).toBeVisible();
});

test("when Canvas cannot be reached, saved work stays and the address is not shown", async ({ page }) => {
  test.skip(which !== "broken", "Needs a site whose CANVAS_FEED_URL does not answer");
  const bodies: Promise<string>[] = [];
  page.on("response", (r) => { bodies.push(r.text().catch(() => "")); });
  const { db } = await signInAs(page, "classes");
  // The sample's last check is more than 6 hours old at 5 PM, so this checks by itself.
  await page.goto("/assignments");
  await expect(page.getByText("Showing what was saved at 8:10 AM. Your steps are safe.")).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(4);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Couldn’t reach Canvas. Your steps are safe.")).toBeVisible();
  const { data } = await db.from("study_settings").select("last_synced_at, last_sync_failed_at").single();
  expect(data?.last_sync_failed_at).not.toBeNull();
  expect(Date.parse(data!.last_synced_at!)).toBeLessThan(Date.parse(data!.last_sync_failed_at!));
  expect((await Promise.all(bodies)).join("\n")).not.toContain("private-token");
});
