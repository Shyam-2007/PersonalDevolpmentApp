import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { seedSample } from "../supabase/seed/sample";
import { newUser } from "./test-user";

const personal = [
  "profile", "targets", "saved_meals", "saved_meal_items", "food_logs", "water_logs", "templates", "template_items", "workouts",
  "workout_sets", "body_weights", "check_ins", "progress_photos", "sleep_logs", "sleep_goals", "assignments", "assignment_steps",
  "study_settings", "goal_settings", "week_modes", "club_goals", "club_people", "club_events", "club_meetings", "club_tasks",
  "club_reviews", "club_handover_notes", "ai_concepts", "ai_explanations", "ai_projects", "books", "reading_logs", "idea_cards",
  "book_responses", "practices",
] as const;

test("each user reads and writes only their own rows", async () => {
  const [a, b] = await Promise.all([newUser("rls-a"), newUser("rls-b")]);
  await seedSample(a.db);
  const aId = (await a.db.auth.getUser()).data.user!.id;
  const visitor = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });

  await Promise.all(personal.map(async (table) => {
    const seen = await b.db.from(table).select("id, user_id").eq("user_id", aId);
    expect(seen.error, table).toBeNull();
    expect(seen.data, table).toEqual([]);
    expect((await visitor.from(table).select("id").limit(1)).error, `${table}, signed out`).not.toBeNull();
    const mine = await a.db.from(table).select("id").limit(1);
    if (mine.data?.[0]) {
      const removed = await b.db.from(table).delete().eq("id", mine.data[0].id).select("id");
      expect(removed.data, `${table}, delete`).toEqual([]);
    }
  }));

  const theirs = await b.db.from("body_weights").insert({ user_id: aId, date: "2027-03-01", weight: 150 });
  expect(theirs.error).not.toBeNull();
  const aBook = (await a.db.from("books").select("id").limit(1).single()).data!.id;
  const link = await b.db.from("reading_logs").insert({ book_id: aBook, date: "2027-03-01", from_page: 0, to_page: 1 });
  expect(link.error, "a row cannot point at someone else's book").not.toBeNull();
});

test("shared lists are read-only and own foods are private", async () => {
  const [a, b] = await Promise.all([newUser("foods-a"), newUser("foods-b")]);
  const aId = (await a.db.auth.getUser()).data.user!.id;
  const shared = (await a.db.from("foods").select("id, owner_id").is("owner_id", null).limit(1).single()).data!;
  expect((await a.db.from("foods").update({ kcal: 1 }).eq("id", shared.id).select()).data).toEqual([]);
  expect((await a.db.from("exercises").delete().neq("name", "")).error).not.toBeNull();
  const food = { name: "Own soup", unit: "bowl", unit_grams: 300, kcal: 50, protein: 2, carbs: 8, fat: 1 };
  expect((await a.db.from("foods").insert(food)).error, "cannot add to the shared list").not.toBeNull();
  const own = await a.db.from("foods").insert({ ...food, owner_id: aId }).select("id").single();
  expect(own.error).toBeNull();
  expect((await b.db.from("foods").select("id").eq("id", own.data!.id)).data).toEqual([]);
  const log = await b.db.from("food_logs").insert({ date: "2027-03-01", meal: "lunch", food_id: own.data!.id, food_name: "x", grams: 1, kcal: 1, protein: 0, carbs: 0, fat: 0 });
  expect(log.error).not.toBeNull();
});

test("progress photos are private to their owner", async () => {
  const [a, b] = await Promise.all([newUser("photo-a"), newUser("photo-b")]);
  const aId = (await a.db.auth.getUser()).data.user!.id;
  const file = new Blob([Buffer.from("not a real photo")], { type: "image/png" });
  const path = `${aId}/test.png`;
  const bucket = "progress-photos";
  expect((await a.db.storage.from(bucket).upload(path, file)).error).toBeNull();
  expect((await b.db.storage.from(bucket).download(path)).error).not.toBeNull();
  expect((await b.db.storage.from(bucket).createSignedUrl(path, 60)).error).not.toBeNull();
  expect((await b.db.storage.from(bucket).upload(`${aId}/other.png`, file)).error).not.toBeNull();
  const link = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
  expect((await fetch(link)).ok).toBe(false);
});
