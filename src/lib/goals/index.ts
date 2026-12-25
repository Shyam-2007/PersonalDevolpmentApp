import "server-only";
import { cache } from "react";
import { addDays, weekStart } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { loadPlan } from "@/lib/plan";
import { summarizeAi, type AiInput } from "@/lib/rules/ai-learning";
import { findMisfits } from "@/lib/rules/assignments";
import { summarizeHonors, type HonorsInput } from "@/lib/rules/honors";
import { summarizePhilosophy, type PhilosophyInput } from "@/lib/rules/philosophy";
import type { GoalSummary } from "@/lib/rules/types";
import { planWeek, type WeekPlan } from "@/lib/time-budget";

/** This week's plan and the settings behind it. Saves the week as heavy the moment it turns heavy. */
export const loadWeek = cache(async () => {
  const { db, userId } = await requireUser();
  const { today } = await getNow();
  const monday = weekStart(today);
  const [plan, settings, saved] = await Promise.all([
    loadPlan(),
    db.from("goal_settings").select("*").single().then(must),
    db.from("week_modes").select("*").eq("week_start", monday).maybeSingle().then(check),
  ]);
  const sunday = addDays(monday, 6);
  const classMinutes = plan.steps
    .filter((s) => s.planned_date && s.planned_date >= monday && s.planned_date <= sunday)
    .reduce((sum, s) => sum + s.minutes, 0);
  const week: WeekPlan = planWeek({ classMinutes, doesNotFit: findMisfits(plan).length > 0, settings, saved });
  if (week.saveHeavy) {
    await db.from("week_modes")
      .upsert({ user_id: userId, week_start: monday, mode: "heavy", set_by_hand: false }, { onConflict: "user_id,week_start" })
      .then(check);
  }
  return { week, settings, monday };
});

export const loadHonors = cache(async (): Promise<HonorsInput> => {
  const { db } = await requireUser();
  const { today } = await getNow();
  const [goals, people, events, meetings, tasks, reviews] = await Promise.all([
    db.from("club_goals").select("*").order("position").order("created_at").then(must),
    db.from("club_people").select("*").order("position").then(must),
    db.from("club_events").select("*").order("date", { ascending: false }).then(must),
    db.from("club_meetings").select("*").order("date", { ascending: false }).then(must),
    db.from("club_tasks").select("*").order("created_at", { ascending: false }).then(must),
    db.from("club_reviews").select("*").order("week_start", { ascending: false }).then(must),
  ]);
  tasks.sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.position - b.position);
  return { today, goals, people, events: events.reverse(), meetings: meetings.reverse(), tasks, reviews };
});

export const loadAi = cache(async (): Promise<AiInput> => {
  const { db } = await requireUser();
  const { today } = await getNow();
  const [concepts, explanations, projects, { week }] = await Promise.all([
    db.from("ai_concepts").select("*").order("position").then(must),
    db.from("ai_explanations").select("*").order("created_at", { ascending: false }).then(must),
    db.from("ai_projects").select("*").order("started_on", { ascending: false }).then(must),
    loadWeek(),
  ]);
  return { today, concepts, explanations, projects, week };
});

export const loadPhilosophy = cache(async (): Promise<PhilosophyInput> => {
  const { db } = await requireUser();
  const { today } = await getNow();
  const [books, readingLogs, ideaCards, responses, practices, { week, settings }] = await Promise.all([
    db.from("books").select("*").order("position").then(must),
    db.from("reading_logs").select("*").order("date", { ascending: false }).then(must),
    db.from("idea_cards").select("*").order("created_at", { ascending: false }).then(must),
    db.from("book_responses").select("*").then(must),
    db.from("practices").select("*").order("start_date", { ascending: false }).then(must),
    loadWeek(),
  ]);
  return { today, books, readingLogs, ideaCards, responses, practices, pagesPerDay: settings.pages_per_day, week };
});

export type GoalSummaries = Record<"honors" | "ai" | "philosophy", GoalSummary>;

export async function loadGoalSummaries(): Promise<GoalSummaries> {
  const [honors, ai, philosophy] = await Promise.all([loadHonors(), loadAi(), loadPhilosophy()]);
  return { honors: summarizeHonors(honors), ai: summarizeAi(ai), philosophy: summarizePhilosophy(philosophy) };
}
