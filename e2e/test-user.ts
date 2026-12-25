import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/db/types";
import { SAMPLE_NOW, seedSample } from "../supabase/seed/sample";

export { SAMPLE_DAY, SAMPLE_NOW } from "../supabase/seed/sample";
const password = "practice-only-password";

/** A brand new made-up user in the practice database, with a database client signed in as them. */
export async function newUser(name: string): Promise<{ email: string; db: SupabaseClient<Database> }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (new URL(url).hostname !== "127.0.0.1") throw new Error("Test users may only be made in the practice database.");
  const db = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const email = `${name}-${randomUUID().slice(0, 8)}@example.test`;
  const { error } = await db.auth.signUp({ email, password });
  if (error) throw error;
  return { email, db };
}

/**
 * Makes a new user, signs in through the real form and returns a database client for checks.
 * sample: fill the account with the made-up data from supabase/seed/sample.ts. False gives a first visit.
 * now: what the app thinks the time is. The default is 5 PM on Friday, February 12, 2027, the day in the mockups.
 */
export async function signInAs(page: Page, name: string, { sample = true, now = SAMPLE_NOW }: { sample?: boolean; now?: string } = {}) {
  const user = await newUser(name);
  if (sample) await seedSample(user.db);
  await setNow(page, now);
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/", { timeout: 20_000 });
  return user;
}

/** Changes the app's clock. Takes effect on the next page load. */
export async function setNow(page: Page, now: string) {
  await page.context().addCookies([{ name: "test-now", value: now, domain: "127.0.0.1", path: "/" }]);
}

/** Full-page picture at the current size, saved in docs/screenshots. The fixed bar sits at the end, as in the mockups. */
export async function screenshot(page: Page, name: string, { fullPage = true } = {}) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".animate-pulse")).toHaveCount(0);
  // A window as tall as the page puts the fixed bar at the end, where it covers nothing.
  const before = page.viewportSize()!;
  if (fullPage) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: before.width, height: Math.max(before.height, height) });
  }
  await page.screenshot({ path: `docs/screenshots/${name}.png`, animations: "disabled" });
  if (fullPage) await page.setViewportSize(before);
}

/** Phone is the default size. Use this for the 1280-pixel check. */
export const laptop = { width: 1280, height: 800 };

/** Fails if anything makes the page scroll sideways. */
export async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
