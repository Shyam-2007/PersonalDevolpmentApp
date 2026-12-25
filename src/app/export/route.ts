import { getNow } from "@/lib/dates/now";
import { must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import type { Database } from "@/lib/db/types";

export const dynamic = "force-dynamic";

const tables = [
  "profile", "targets", "saved_meals", "saved_meal_items", "food_logs", "water_logs", "templates", "template_items", "workouts",
  "workout_sets", "body_weights", "check_ins", "progress_photos", "sleep_logs", "sleep_goals", "assignments", "assignment_steps",
  "study_settings", "goal_settings", "week_modes", "club_goals", "club_people", "club_events", "club_meetings", "club_tasks",
  "club_reviews", "club_handover_notes", "ai_concepts", "ai_explanations", "ai_projects", "books", "reading_logs", "idea_cards",
  "book_responses", "practices",
] as const satisfies (keyof Database["public"]["Tables"])[];

const PAGE = 1000;

/** Everything Shyam saved, as one file. The free database plan has no automatic backups. */
export async function GET() {
  const { db, userId } = await requireUser();
  const { today } = await getNow();

  async function pages(read: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>) {
    const rows: unknown[] = [];
    // The database returns at most 1,000 rows at a time.
    for (let from = 0; ; from += PAGE) {
      const page = must(await read(from, from + PAGE - 1));
      rows.push(...page);
      if (page.length < PAGE) return rows;
    }
  }
  const data = Object.fromEntries(await Promise.all(tables.map(async (t) => [t, await pages((from, to) => db.from(t).select("*").order("id").range(from, to))] as const)));
  const ownFoods = await pages((from, to) => db.from("foods").select("*").eq("owner_id", userId).order("id").range(from, to));
  const exercises = must(await db.from("exercises").select("id, name").order("id").limit(PAGE));
  const body = { exported_on: today, note: "Progress photos are not included. Exercise names are listed so workouts can be read.", ...data, own_foods: ownFoods, exercises };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="personal-development-${today}.json"`,
      "cache-control": "no-store",
    },
  });
}
