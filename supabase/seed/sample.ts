import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, dateRange, instantAt, weekStart } from "../../src/lib/dates";
import type { Database, TablesInsert } from "../../src/lib/db/types";

/** The day the mockups show. */
export const SAMPLE_DAY = "2027-02-12";
/** 5 PM in Los Angeles on that day, for the test clock. */
export const SAMPLE_NOW = "2027-02-13T01:00:00.000Z";

type Db = SupabaseClient<Database>;
type Tables = Database["public"]["Tables"];
type Result = { data: unknown; error: { message: string } | null };
const ok = <T extends Result>(r: T): NonNullable<T["data"]> => {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T["data"]>;
};

/**
 * Made-up data for a brand new practice account, close to what the mockups show.
 * Every name, date and number is invented. Never run this against the real project.
 */
export async function seedSample(db: Db, today = SAMPLE_DAY) {
  const day = (offset: number) => addDays(today, offset);
  const at = (offset: number, time: string) => instantAt(day(offset), time).toISOString();
  await Promise.all([physique(db, day, at), sleep(db, today, at), classes(db, today, day, at), club(db, day, at), ai(db, today, day, at), philosophy(db, day, at)]);
}

type Day = (offset: number) => string;
type At = (offset: number, time: string) => string;

async function physique(db: Db, day: Day, at: At) {
  const foods: TablesInsert<"food_logs">[] = [];
  const add = (offset: number, meal: Tables["food_logs"]["Row"]["meal"], name: string, grams: number, kcal: number, protein: number, carbs: number, fat: number) =>
    foods.push({ date: day(offset), meal, food_name: name, grams, kcal, protein, carbs, fat });
  // Today: 1,767 kcal, 203 g carbs, 116 g protein, 53 g fat.
  add(0, "breakfast", "Medu vada, typical", 150, 420, 14, 42, 21);
  add(0, "breakfast", "Greek yogurt, nonfat", 250, 148, 25, 9, 1);
  add(0, "lunch", "White rice, cooked", 300, 390, 8, 85, 1);
  add(0, "lunch", "Chicken thigh, cooked, skinless", 220, 460, 57, 0, 24);
  add(0, "snack", "Banana", 236, 210, 3, 54, 1);
  add(0, "snack", "Protein bar", 40, 139, 9, 13, 5);
  // The 34 days before, with a few days that were never logged.
  const skipped = new Set([-9, -17, -26]);
  for (let i = -34; i < 0; i++) {
    if (skipped.has(i)) continue;
    const k = 1 + (((i * 37) % 11) + 5) / 100;
    add(i, "breakfast", "Oats, dry", 100, 700 * k, 40, 95, 18);
    add(i, "lunch", "Chicken biryani, typical", 450, 900 * k, 62, 98, 28);
    add(i, "dinner", "Salmon, cooked", 250, 960 * k, 74, 92, 31);
  }
  const listed = ok(await db.from("foods").select("id, name").in("name", [...new Set(foods.map((f) => f.food_name))]));
  ok(await db.from("food_logs").insert(foods.map((f) => ({ ...f, food_id: listed.find((x) => x.name === f.food_name)?.id ?? null }))));

  ok(await db.from("water_logs").insert([
    ...Array.from({ length: 7 }, () => ({ date: day(0), ounces: 8 })),
    ...dateRange(day(-6), 6).map((date) => ({ date, ounces: 96 })),
  ]));

  // Weigh-ins drift from about 177 to 174.4, with noise and a few missing days.
  const weights: TablesInsert<"body_weights">[] = [];
  for (let i = -49; i <= 0; i++) {
    if (i % 9 === 0 && i !== 0) continue;
    const noise = (((i * 53) % 17) - 8) / 12;
    weights.push({ date: day(i), weight: Math.round((174.3 - i * 0.056 + noise) * 10) / 10 });
  }
  ok(await db.from("body_weights").insert(weights));

  const templates = ok(await db.from("templates").select("id, name, template_items(exercise_id, position, sets, reps_min, reps_max, rest_seconds)").eq("suggested", false));
  const plan: [number, string, number][] = [
    [-25, "Legs", 0], [-23, "Chest Back", 0], [-21, "Arms", 0], [-18, "Legs", 1], [-16, "Chest Back", 1], [-14, "Arms", 1],
    [-11, "Legs", 2], [-9, "Chest Back", 2], [-7, "Arms", 2], [-4, "Chest Back", 3], [-3, "Legs", 3], [-1, "Arms", 3]];
  for (const [offset, name, week] of plan) {
    const template = templates.find((t) => t.name === name)!;
    const workout = ok(await db.from("workouts").insert({
      date: day(offset), template_id: template.id, name, started_at: at(offset, "17:00"), finished_at: at(offset, "18:05"),
    }).select("id").single());
    ok(await db.from("workout_sets").insert(template.template_items.flatMap((item) =>
      Array.from({ length: item.sets }, (_, s) => ({
        workout_id: workout.id, exercise_id: item.exercise_id, exercise_position: item.position, set_number: s + 1,
        weight: 60 + item.position * 20 + week * 5 - s * 5, reps: Math.min(item.reps_max, item.reps_min + ((week + s) % 3)), done: true,
        reps_min: item.reps_min, reps_max: item.reps_max, rest_seconds: item.rest_seconds,
      })))));
  }
  const foodIds = ok(await db.from("foods").select("id, name").in("name", ["Oats, dry", "Whole milk", "Banana", "Almonds"]));
  const meal = ok(await db.from("saved_meals").insert({ name: "Usual oats" }).select("id").single());
  ok(await db.from("saved_meal_items").insert(foodIds.map((f) => ({ saved_meal_id: meal.id, food_id: f.id, grams: f.name === "Whole milk" ? 240 : f.name === "Almonds" ? 20 : 80 }))));
  ok(await db.from("check_ins").insert({
    period_start: day(-28), period_end: day(-15), waist_in: 33.5, energy: 4, hunger: 3, sleep: 3, pain: false,
    suggestion: { rule: 4, calories: 2650, protein_g: 180, carbs_g: 300, fat_g: 80, title: "Keep 2,650 kcal", reason: "You are losing at the planned pace." },
    reason: "You are losing at the planned pace.", decision: "accepted", decided_at: at(-15, "20:00"),
  }));
}

async function sleep(db: Db, today: string, at: At) {
  // Night before, bedtime to wake time. The missing night is left blank on purpose.
  const nights: [number, string, string, boolean][] = [
    [-6, "00:40", "08:20", true], [-4, "23:05", "06:35", false], [-3, "22:50", "06:25", false],
    [-2, "23:20", "06:30", false], [-1, "22:40", "06:25", false], [0, "22:45", "06:30", false]];
  ok(await db.from("sleep_logs").insert(nights.map(([offset, asleep, awake, afterMidnight]) => ({
    wake_date: addDays(today, offset), asleep_at: at(afterMidnight ? offset : offset - 1, asleep), awake_at: at(offset, awake),
  }))));
}

async function classes(db: Db, today: string, day: Day, at: At) {
  // [title, course, due, finished, steps: [title, minutes, planned day, done]]
  const work: [string, string, number, boolean, [string, number, number, boolean][]][] = [
    ["Math quiz", "Math", 1, false, [["Review chapter 4", 25, 0, false], ["Take the quiz", 30, 1, false]]],
    ["Economics homework 4", "Economics", 2, false, [["First few questions", 25, 0, true], ["Finish the questions", 35, 0, false]]],
    ["English discussion", "English", 2, false, [["Read the prompt and take notes", 15, -1, true], ["Write your post", 30, 0, false]]],
    ["Economics homework 5", "Economics", 4, false, [["Start the questions", 25, 3, false], ["Finish the questions", 35, 3, false]]],
    ["Math homework 6", "Math", 5, false, [["First few problems", 35, 3, false], ["Finish the problems", 40, 4, false]]],
    ["History essay", "History", 7, false, [["Choose a question", 60, 1, false], ["Find three sources", 45, 3, false], ["Write a draft", 120, 2, false], ["Edit and submit", 60, 5, false]]],
    ["Economics discussion 3", "Economics", -2, false, [["Read the prompt and take notes", 15, -3, true], ["Write the post", 30, -3, true]]],
    ...Array.from({ length: 12 }, (_, i): [string, string, number, boolean, [string, number, number, boolean][]] =>
      [`${["Math homework", "Economics homework", "English discussion", "History reading"][i % 4]} ${Math.floor(i / 4) + 1}`, ["Math", "Economics", "English", "History"][i % 4], -4 - i, true, [["Start it", 25, -6 - i, true], ["Finish it", 35, -5 - i, true]]]),
  ];
  const assignments = ok(await db.from("assignments").insert(work.map(([title, course, due, finished], i) => ({
    title, course, due_date: day(due), feed_uid: `sample-${i}`, url: "https://canvas.example.test/assignment", last_seen_at: at(0, "08:10"),
    description: "Made-up instructions. Answer every question and show your work.", done_at: finished ? at(due, "20:00") : null,
  }))).select("id, feed_uid"));
  ok(await db.from("assignment_steps").insert(work.flatMap(([, , , , steps], i) => steps.map(([title, minutes, planned, done], position) => ({
    assignment_id: assignments.find((a) => a.feed_uid === `sample-${i}`)!.id,
    title, minutes, position, planned_date: day(planned), done_at: done ? at(Math.min(planned, 0), "16:00") : null,
  })))));
  ok(await db.from("study_settings").update({ last_synced_at: at(0, "08:10"), last_spread_on: today }).gte("daily_cap_minutes", 0));
}

async function club(db: Db, day: Day, at: At) {
  const people = ok(await db.from("club_people").select("id, role, position").order("position"));
  const person = (role: string) => people.find((p) => p.role === role)!.id;
  const goals = ok(await db.from("club_goals").insert([
    { term: "Spring", title: "Reach more people", measured: true, target_number: 120, current_number: 42, unit: "people", position: 1 },
    { term: "Spring", title: "Remove barriers to joining", measured: true, target_number: 5, current_number: 2, unit: "removed", position: 2 },
    { term: "Spring", title: "Build software for the program", measured: false, position: 3 },
  ], { defaultToNull: false }).select("id, position"));
  const goal = (n: number) => goals.find((g) => g.position === n)!.id;
  const events = ok(await db.from("club_events").insert([
    { title: "Community night", date: day(21), budget: 300, spent: 45 },
    { title: "Scholarship workshop", date: day(63), budget: 150 },
    { title: "Welcome social", date: day(-14), budget: 200, spent: 180 },
  ], { defaultToNull: false }).select("id, title"));
  const event = (title: string) => events.find((e) => e.title === title)!.id;
  const meetings = ok(await db.from("club_meetings").insert([
    { date: day(3) },
    { date: day(-11), agenda: "Plan community night.\nHow students hear about Honors.", notes: "Evening works better than lunch. Many students did not know the program is open to part-time students." },
    { date: day(-25), agenda: "Officer kickoff" },
  ], { defaultToNull: false }).select("id, date"));
  const last = meetings.find((m) => m.date === day(-11))!.id;

  type Task = TablesInsert<"club_tasks">;
  const list = (eventId: string, start: number, doneCount: number): Task[] => ([
    ["Set the goal and pick who runs it", null, -28], ["Set the budget", "treasurer", -28],
    ["Book the room and any speaker", "secretary", -21], ["Announce it and open sign-ups", "pr_manager", -14],
    ["Confirm the room, supplies and helpers", "vice_president", -7], ["Send a reminder", "pr_manager", -2],
    ["Do a run-through", "vice_president", -2], ["Run the event", "vice_president", 0],
    ["Record spending", "treasurer", 2], ["Thank people and write a handover note", "secretary", 2],
  ] as [string, string | null, number][]).map(([title, role, offset], i) => ({
    title, event_id: eventId, position: i, due_date: day(start + offset), meeting_id: null, goal_id: null, keep_until: null,
    owner_kind: role ? "person" as const : "me" as const, person_id: role ? person(role) : null,
    done_at: i < doneCount ? at(Math.min(0, start + offset), "15:00") : null,
  }));
  const mine = (title: string, due: number, goalId: string | null, eventId: string | null = null, meetingId: string | null = null): Task => ({
    title, owner_kind: "me", person_id: null, due_date: day(due), goal_id: goalId, event_id: eventId, meeting_id: meetingId, position: 0, done_at: null, keep_until: null });
  const night = event("Community night");
  ok(await db.from("club_tasks").insert([
    ...list(night, 21, 2), ...list(event("Welcome social"), -14, 10),
    mine("Email the director about meeting times", 4, goal(2)), mine("List three problems software could fix", 6, goal(3)),
    mine("Visit two classes", 7, goal(1)), mine("Order name tags", 10, null, night),
    mine("Ask a counselor about requirements", 12, goal(2), null, last), mine("Update the member list", 13, null),
    { ...mine("Draft the poster", 5, null, night, last), owner_kind: "person", person_id: person("pr_assistant") },
    { ...mine("Find a photographer", 14, null, night), owner_kind: "unassigned" },
  ]));
  ok(await db.from("club_reviews").insert({ week_start: addDays(weekStart(day(0)), -7), reviewed_on: day(-5), moved: "Two class visits done.", stuck: "Meeting times.", hand_off: "Poster." }));
  const notes: TablesInsert<"club_handover_notes">[] = [
    { title: "Officer kickoff", worked: "Giving each lead one clear area.", change: "Shorter introductions.", details: "" },
    { title: "Booking a room", worked: "Asking two weeks ahead got the first choice.", change: "", details: "The form needs the event name, date and head count." },
    { title: "Welcome social", event_id: event("Welcome social"), worked: "Food by the door kept people talking in line.", change: "Start sign-ups three weeks early, not one.", details: "Room holds 60. Budget $200, spent $180." },
  ];
  for (const note of notes) ok(await db.from("club_handover_notes").insert(note));
}

async function ai(db: Db, today: string, day: Day, at: At) {
  const concepts = ok(await db.from("ai_concepts").select("id, position").order("position"));
  const monday = weekStart(today);
  for (const c of concepts.slice(0, 4)) {
    const started = addDays(monday, (c.position - 5) * 7);
    ok(await db.from("ai_concepts").update({ status: "clear", started_on: started, resource_done_at: instantAt(started, "18:00").toISOString(), tried_at: instantAt(addDays(started, 2), "18:00").toISOString() }).eq("id", c.id));
    ok(await db.from("ai_explanations").insert({ concept_id: c.id, date: addDays(started, 3), text: "A made-up explanation in plain words.", result: "clear" }));
  }
  ok(await db.from("ai_concepts").update({ status: "active", started_on: monday, resource_done_at: at(-2, "18:00"), tried_at: at(-1, "18:00") }).eq("id", concepts[4].id));
  ok(await db.from("ai_explanations").insert({ concept_id: concepts[4].id, date: today, text: "You start somewhere on a hill of errors and take small steps in whichever direction goes down fastest. The size of each step" }));
  ok(await db.from("ai_projects").update({ started_on: day(-39), latest_note: "The calorie circle now reads real food logs." }).eq("monthly", false));
  ok(await db.from("ai_projects").insert([
    { title: "Protein sorter", goal: "Sort 20 foods with a simple rule and count its mistakes.", monthly: true, started_on: day(-9), status: "active" as const },
    { title: "Weight trend line", goal: "Fit a line to weigh-ins.", monthly: true, started_on: day(-35), finished_on: day(-15), status: "finished" as const,
      built: "A line through 30 days of weigh-ins.", broke: "One wrong entry pulled the whole line up.", learned: "Look at the data before fitting anything." },
  ].map((p) => ({ finished_on: null, built: "", broke: "", learned: "", ...p }))));
}

async function philosophy(db: Db, day: Day, at: At) {
  const books = ok(await db.from("books").select("id, title"));
  const book = (title: string) => books.find((b) => b.title === title)!.id;
  ok(await db.from("books").update({ status: "finished", total_pages: 40, started_on: day(-28), finished_on: day(-24) }).eq("id", book("Apology")));
  ok(await db.from("books").update({ status: "finished", total_pages: 62, started_on: day(-19), finished_on: day(-9) }).eq("id", book("Enchiridion")));
  ok(await db.from("books").update({ status: "reading", total_pages: 180, started_on: day(-8) }).eq("id", book("Meditations")));
  const log = (title: string, rows: [number, number, number][]) => rows.map(([offset, from_page, to_page]) => ({ book_id: book(title), date: day(offset), from_page, to_page }));
  ok(await db.from("reading_logs").insert([
    ...log("Apology", [[-28, 0, 12], [-26, 12, 26], [-24, 26, 40]]),
    ...log("Enchiridion", [[-19, 0, 14], [-16, 14, 30], [-12, 30, 48], [-9, 48, 62]]),
    ...log("Meditations", [[-8, 0, 12], [-7, 12, 22], [-6, 22, 32], [-5, 32, 44], [-3, 44, 54], [-2, 54, 62], [-1, 62, 72]]),
  ]));
  const card = (title: string, page: number, quote: string, meaning: string, stance: "agree" | "disagree" | "unsure", why: string) => ({ book_id: book(title), page, quote, meaning, stance, why });
  const cards: ReturnType<typeof card>[] = [
    card("Apology", 21, "The unexamined life is not worth living.", "Looking at how I live is part of living well.", "agree", "I notice drift only when I stop and look."),
    card("Apology", 9, "I do not think that I know what I do not know.", "Admitting a gap is the start of learning.", "agree", ""),
    card("Enchiridion", 14, "Seek not that the things which happen should happen as you wish.", "Want what happens, instead of fighting it.", "disagree", "Some things should be changed, not accepted."),
    card("Enchiridion", 1, "There are things which are within our power, and there are things which are beyond our power.", "Put effort only where effort changes something.", "unsure", "Some things feel half in my power, like how a club event turns out."),
    card("Enchiridion", 6, "Men are disturbed not by things, but by the views which they take of things.", "The event is one thing. The story I tell about it is another.", "agree", "A bad quiz score hurts more when I decide what it says about me."),
  ];
  const ids: string[] = [];
  for (const c of cards) ids.push(ok(await db.from("idea_cards").insert(c).select("id").single()).id);
  ok(await db.from("book_responses").insert([
    { book_id: book("Apology"), claim: "Caring for the soul matters more than safety or money.", argument: "I agree, because the choices I regret are the ones I did not think about.", best_reply: "Most people have to care about safety first.", finished_at: at(-22, "20:00") },
    { book_id: book("Enchiridion"), claim: "We suffer from our judgments, and those are ours to change.", argument: "", best_reply: "", finished_at: null },
  ]));
  ok(await db.from("practices").insert({ idea_card_id: ids[3], start_date: day(-3), days_done: [day(-3), day(-2), day(-1)] }));
}
