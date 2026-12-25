import { afterEach, expect, test, vi } from "vitest";
import { supabaseUrl } from "./env";

afterEach(() => vi.unstubAllEnvs());

test("returns the setting when it exists", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  expect(supabaseUrl()).toBe("http://127.0.0.1:54321");
});

test("names the missing setting instead of failing mysteriously", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  expect(() => supabaseUrl()).toThrow("NEXT_PUBLIC_SUPABASE_URL");
});
