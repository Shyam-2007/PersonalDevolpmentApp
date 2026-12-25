import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/db/types";
import { dateOf } from "../src/lib/dates";
import { seedSample } from "../supabase/seed/sample";

// Makes a practice account full of made-up data, dated up to today, so the app can be tried by hand.
process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (new URL(url).hostname !== "127.0.0.1") throw new Error("Sample data only goes into the practice database.");
const db = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
const email = "demo@example.test";
const password = "practice-only-password";
const { error } = await db.auth.signUp({ email, password });
if (error) throw new Error(error.code === "user_already_exists" ? "The demo account already exists. Run npm run db:reset first to start over." : error.message);
await seedSample(db, dateOf(new Date()));
console.log(`Sign in with ${email} and ${password}`);
