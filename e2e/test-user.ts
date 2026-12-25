import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

/** Creates a made-up user in the practice database if needed, then signs in through the real form. */
export async function signInAs(page: Page, name: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (new URL(url).hostname !== "127.0.0.1") {
    throw new Error("Test users may only be made in the practice database.");
  }
  const email = `${name}@example.test`;
  const password = "practice-only-password";

  const supabase = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.auth.signUp({ email, password });
  if (error && error.code !== "user_already_exists") throw error;

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
  return email;
}
