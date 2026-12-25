"use server";

import { revalidatePath } from "next/cache";
import { addDays, weekStart, type DateString } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError } from "@/lib/db/result";
import type { NewRow, RowChange } from "@/lib/db/rows";
import { requireUser, type Db } from "@/lib/db/server";
import { draftDate, honorsSettings, isLead, keepGoalNumbers, keepUntil, makeChecklist, moveChecklist, termOf, withGoalNumbers, withoutGoalNumbers } from "@/lib/rules/honors";

const GONE = "That is not there any more. Reload the page.";

function text(value: unknown, name: string, max: number, optional = false): string {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean && !optional) throw new UserError(`${name} cannot be empty.`);
  if (clean.length > max) throw new UserError(`${name} is too long. Keep it under ${max.toLocaleString("en-US")} characters.`);
  return clean;
}
function date(value: unknown, name: string): DateString {
  const real = typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value))
    && new Date(value).toISOString().startsWith(value);
  if (!real) throw new UserError(`${name} needs a real date.`);
  return value as string;
}
/** A number typed as text. Empty gives null. */
function amount(value: unknown, name: string): number | null {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean) return null;
  const n = Number(clean);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) throw new UserError(`${name} needs to be a number from 0 to 10,000,000.`);
  return Math.round(n * 100) / 100;
}
function id(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9a-f-]{36}$/i.test(value)) throw new UserError(GONE);
  return value;
}
/** For writes that must hit a row. */
function found(rows: unknown[]) {
  if (!rows.length) throw new UserError(GONE);
}
/** Runs the work signed in, then refreshes every page that shows club data. */
const change = (work: (db: Db, today: DateString) => Promise<void>) => runAction(async () => {
  const { db } = await requireUser();
  await work(db, (await getNow()).today);
  revalidatePath("/", "layout");
  return null;
});

// Tasks: one list behind the board, the event checklists and the meetings --------------------
export type TaskInput = {
  title: string;
  /** "me", "unassigned" or a person's id. */
  who: string; due: string;
  /** "event:id", "goal:id" or empty. */
  partOf: string;
  /** Set for a new action item, which needs who and when. */
  meetingId?: string | null;
};

async function taskFields(db: Db, input: TaskInput, needsWhoAndWhen: boolean) {
  const title = text(input.title, "Task", 200);
  if (needsWhoAndWhen) {
    if (!input.who || input.who === "unassigned") throw new UserError("Pick who does it.");
    if (!input.due) throw new UserError("Pick when it is due.");
  }
  const person_id = input.who === "me" || input.who === "unassigned" ? null : id(input.who);
  if (person_id) {
    const person = await db.from("club_people").select("active").eq("id", person_id).maybeSingle().then(check);
    if (!person?.active) throw new UserError("That person is not active any more. Pick someone else.");
  }
  const [kind, part] = input.partOf.split(":");
  return {
    title, person_id, owner_kind: person_id ? "person" as const : input.who === "me" ? "me" as const : "unassigned" as const,
    due_date: input.due ? date(input.due, "Due") : null,
    event_id: kind === "event" ? id(part) : null, goal_id: kind === "goal" ? id(part) : null,
  };
}

export async function addTask(input: TaskInput) {
  return change(async (db) => {
    const meeting_id = input.meetingId ? id(input.meetingId) : null;
    const fields = await taskFields(db, input, meeting_id !== null);
    const last = await db.from("club_tasks").select("position").order("position", { ascending: false }).limit(1).then(must);
    await db.from("club_tasks").insert({ ...fields, meeting_id, position: (last[0]?.position ?? -1) + 1 }).then(check);
  });
}

export async function saveTask(taskId: string, input: TaskInput) {
  return change(async (db) => {
    const fields = await taskFields(db, input, false);
    await db.from("club_tasks").update(fields).eq("id", id(taskId)).select("id").then(must).then(found);
  });
}

export async function setTaskDone(taskId: string, done: boolean) {
  return change(async (db) => {
    const { instant } = await getNow();
    await db.from("club_tasks").update({ done_at: done ? instant.toISOString() : null }).eq("id", id(taskId)).select("id").then(must).then(found);
  });
}

export async function deleteTask(taskId: string) {
  return change(async (db) => {
    await db.from("club_tasks").delete().eq("id", id(taskId)).select("id").then(must).then(found);
  });
}

export async function handOver(taskId: string, personId: string) {
  return change(async (db) => {
    await db.from("club_tasks").update({ owner_kind: "person", person_id: id(personId), keep_until: null })
      .eq("id", id(taskId)).eq("owner_kind", "me").select("id").then(must).then(found);
  });
}
export async function takeBack(taskId: string) {
  return change(async (db) => {
    await db.from("club_tasks").update({ owner_kind: "me", person_id: null }).eq("id", id(taskId)).select("id").then(must).then(found);
  });
}
/** "Not now" on the hand-over hint. */
export async function keepTask(taskId: string) {
  return change(async (db, today) => {
    await db.from("club_tasks").update({ keep_until: keepUntil(today) }).eq("id", id(taskId)).select("id").then(must).then(found);
  });
}

// Term goals ---------------------------------------------------------------------------------
async function checkRoom(db: Db, adding: number) {
  const { count, error } = await db.from("club_goals").select("id", { count: "exact", head: true }).is("done_at", null);
  if (error) throw new Error(error.message);
  if ((count ?? 0) + adding > honorsSettings.maxActiveGoals) {
    throw new UserError(`${honorsSettings.maxActiveGoals} goals at a time is the limit. Finish or delete one first.`);
  }
}
async function insertGoals(db: Db, today: DateString, rows: Omit<NewRow<"club_goals">, "position" | "term">[]) {
  await checkRoom(db, rows.length);
  const last = await db.from("club_goals").select("position").order("position", { ascending: false }).limit(1).then(must);
  const first = (last[0]?.position ?? 0) + 1;
  await db.from("club_goals").insert(rows.map((r, i) => ({ ...r, term: termOf(today), position: first + i })), { defaultToNull: false }).then(check);
}

/** The first pick: just titles. How to measure each one can wait. */
export async function pickGoals(titles: string[]) {
  return change(async (db, today) => {
    const picked = titles.filter((t) => t.trim()).map((t) => ({ title: text(t, "Goal", 200) }));
    if (!picked.length) throw new UserError("Write at least one goal.");
    await insertGoals(db, today, picked);
  });
}

export type GoalInput = { title: string; measure: "number" | "done" | null; soFar: string; target: string; unit: string };
function goalFields(input: GoalInput) {
  const title = text(input.title, "Goal", 200);
  if (input.measure !== "number") return { title, measured: input.measure === "done", target_number: null, current_number: 0, unit: "" };
  const target = amount(input.target, "Target");
  if (!target) throw new UserError("Target needs to be more than 0.");
  return { title, measured: true, target_number: target, current_number: amount(input.soFar, "So far") ?? 0, unit: text(input.unit, "What you count", 40, true) };
}
export async function saveGoal(goalId: string | null, input: GoalInput) {
  return change(async (db, today) => {
    const fields = goalFields(input);
    if (goalId) await db.from("club_goals").update(fields).eq("id", id(goalId)).select("id").then(must).then(found);
    else await insertGoals(db, today, [fields]);
  });
}
export async function setGoalDone(goalId: string, done: boolean) {
  return change(async (db) => {
    if (!done) await checkRoom(db, 1);
    const { instant } = await getNow();
    await db.from("club_goals").update({ done_at: done ? instant.toISOString() : null }).eq("id", id(goalId)).select("id").then(must).then(found);
  });
}
export async function snoozeGoal(goalId: string) {
  return change(async (db, today) => {
    await db.from("club_goals").update({ snoozed_until: addDays(today, honorsSettings.snoozeDays) }).eq("id", id(goalId)).select("id").then(must).then(found);
  });
}
export async function deleteGoal(goalId: string) {
  return change(async (db) => {
    await db.from("club_goals").delete().eq("id", id(goalId)).select("id").then(must).then(found);
  });
}

// Events -------------------------------------------------------------------------------------
export type EventInput = { title: string; date: string; budget: string; spent: string; notes: string };

/** Adds the event and its dated checklist. */
export async function addEvent(input: EventInput) {
  return change(async (db, today) => {
    const event = { title: text(input.title, "Name", 200), date: date(input.date, "Date"), budget: amount(input.budget, "Budget") };
    if (event.date < today) throw new UserError("Pick today or a later day.");
    const people = await db.from("club_people").select("*").order("position").then(must);
    const { id: event_id } = await db.from("club_events").insert(event).select("id").single().then(must);
    try {
      await db.from("club_tasks").insert(makeChecklist(event.date, today, people).map((t) => ({ ...t, event_id }))).then(check);
    } catch (error) {
      // No event without its checklist, so trying again does not leave two events.
      await db.from("club_events").delete().eq("id", event_id);
      throw error;
    }
  });
}

/** Moving the date moves the open tasks with it. */
export async function saveEvent(eventId: string, input: EventInput) {
  return change(async (db, today) => {
    const fields = {
      title: text(input.title, "Name", 200), date: date(input.date, "Date"), budget: amount(input.budget, "Budget"),
      spent: amount(input.spent, "Spent so far") ?? 0, notes: text(input.notes, "Notes", 5000, true),
    };
    const old = await db.from("club_events").select("date").eq("id", id(eventId)).maybeSingle().then(check);
    if (!old) throw new UserError(GONE);
    if (fields.date !== old.date && fields.date < today) throw new UserError("Pick today or a later day.");
    await db.from("club_events").update(fields).eq("id", eventId).then(check);
    if (fields.date !== old.date) {
      const tasks = await db.from("club_tasks").select("*").eq("event_id", eventId).then(must);
      await Promise.all(moveChecklist(tasks, old.date, fields.date, today)
        .map((t) => db.from("club_tasks").update({ due_date: t.due_date }).eq("id", t.id).then(check)));
    }
  });
}

export async function deleteEvent(eventId: string) {
  return change(async (db) => {
    await db.from("club_events").delete().eq("id", id(eventId)).select("id").then(must).then(found);
  });
}

export async function addSpending(eventId: string, value: string) {
  return change(async (db) => {
    const added = amount(value, "Amount");
    if (!added) throw new UserError("Amount needs to be more than 0.");
    // Only writes if nothing else changed the total in between.
    for (let attempt = 0; attempt < 3; attempt++) {
      const event = await db.from("club_events").select("spent").eq("id", id(eventId)).maybeSingle().then(check);
      if (!event) throw new UserError(GONE);
      const spent = Math.round((event.spent + added) * 100) / 100;
      const rows = await db.from("club_events").update({ spent }).eq("id", eventId).eq("spent", event.spent).select("id").then(must);
      if (rows.length) return;
    }
    throw new UserError("The total just changed. Try again.");
  });
}

// Meetings -----------------------------------------------------------------------------------
export type MeetingInput = { date: string; agenda: string; notes: string };
export async function saveMeeting(meetingId: string | null, input: MeetingInput) {
  return change(async (db) => {
    const fields = { date: date(input.date, "Date"), agenda: text(input.agenda, "Agenda", 5000, true), notes: text(input.notes, "Notes", 10_000, true) };
    if (meetingId) await db.from("club_meetings").update(fields).eq("id", id(meetingId)).select("id").then(must).then(found);
    else await db.from("club_meetings").insert(fields).then(check);
  });
}
export async function deleteMeeting(meetingId: string) {
  return change(async (db) => {
    await db.from("club_meetings").delete().eq("id", id(meetingId)).select("id").then(must).then(found);
  });
}

// Officers -----------------------------------------------------------------------------------
/** Names and roles only. Anything that looks like contact details or a student ID is refused. */
export async function savePerson(personId: string, input: { name: string; leadId: string; active: boolean }) {
  return change(async (db) => {
    const name = text(input.name, "Name", 80, true);
    if (/@|\d{4,}|\d{3}\D{0,2}\d{3}/.test(name)) throw new UserError("Only a name goes here. No emails, phone numbers or student IDs.");
    const people = await db.from("club_people").select("*").then(must);
    const person = people.find((p) => p.id === id(personId));
    if (!person) throw new UserError(GONE);
    const fields: RowChange<"club_people"> = { name, active: input.active === true };
    if (!isLead(person) && input.leadId) {
      const lead = people.find((p) => p.id === input.leadId);
      if (!lead || !isLead(lead)) throw new UserError("Pick one of the four leads.");
      fields.lead_id = lead.id;
    }
    await db.from("club_people").update(fields).eq("id", person.id).then(check);
    if (!fields.active) {
      await db.from("club_tasks").update({ owner_kind: "unassigned", person_id: null }).eq("person_id", person.id).is("done_at", null).then(check);
    }
  });
}

// Weekly review ------------------------------------------------------------------------------
const answers = { moved: "What moved each goal", stuck: "What is stuck", hand_off: "What you can hand off" } as const;
export type Answer = keyof typeof answers;
const answer = (key: Answer, value: unknown) => withoutGoalNumbers(text(value, answers[key], 5000, true));

async function reviewRow(db: Db, week: string, today: DateString) {
  const week_start = date(week, "Week");
  if (weekStart(week_start) !== week_start || week_start > today || week_start < addDays(weekStart(today), -7)) throw new UserError("That week is closed. Reload the page.");
  const { userId } = await requireUser();
  await db.from("club_reviews").upsert({ user_id: userId, week_start, reviewed_on: draftDate(week_start) }, { onConflict: "user_id,week_start", ignoreDuplicates: true }).then(check);
  return week_start;
}

/** Saves one answer while it is being typed. The review stays a draft until "Finish review". */
export async function saveAnswer(week: string, key: Answer, value: string) {
  return change(async (db, today) => {
    if (!Object.hasOwn(answers, key)) throw new UserError(GONE);
    const fields: RowChange<"club_reviews"> = { [key]: answer(key, value) };
    const week_start = await reviewRow(db, week, today);
    // Editing a finished review keeps the goal numbers saved with it.
    if (key === "moved") {
      const { moved } = await db.from("club_reviews").select("moved").eq("week_start", week_start).single().then(must);
      fields.moved = keepGoalNumbers(moved, answer(key, value));
    }
    await db.from("club_reviews").update(fields).eq("week_start", week_start).then(check);
  });
}

export async function finishReview(week: string, input: Record<Answer, string>) {
  return change(async (db, today) => {
    const fields = { moved: answer("moved", input.moved), stuck: answer("stuck", input.stuck), hand_off: answer("hand_off", input.hand_off) };
    const goals = await db.from("club_goals").select("*").order("position").then(must);
    await db.from("club_reviews").update({ ...fields, moved: withGoalNumbers(fields.moved, goals), reviewed_on: today })
      .eq("week_start", await reviewRow(db, week, today)).then(check);
  });
}

// Handover notes -----------------------------------------------------------------------------
export type NoteInput = { title: string; eventId: string; worked: string; change: string; details: string };
export async function saveNote(noteId: string | null, input: NoteInput) {
  return change(async (db) => {
    const fields = {
      title: text(input.title, "Title", 200), event_id: input.eventId ? id(input.eventId) : null,
      worked: text(input.worked, "What worked", 5000, true), change: text(input.change, "What to change", 5000, true),
      details: text(input.details, "Details", 5000, true),
    };
    if (!fields.worked && !fields.change && !fields.details) throw new UserError("Write at least one thing to pass on.");
    if (noteId) await db.from("club_handover_notes").update(fields).eq("id", id(noteId)).select("id").then(must).then(found);
    else await db.from("club_handover_notes").insert(fields).then(check);
  });
}
export async function deleteNote(noteId: string) {
  return change(async (db) => {
    await db.from("club_handover_notes").delete().eq("id", id(noteId)).select("id").then(must).then(found);
  });
}
