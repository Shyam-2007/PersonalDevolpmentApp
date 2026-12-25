import { describe, expect, test } from "vitest";
import { addDays } from "@/lib/dates";
import {
  dayWord, dueWords, explainMisfit, findMisfits, midSentence, minutesPerDay, movedAtStopTime, nextAfterToday, spreadSteps,
  starterStepsFor, summarizeToday, turnInQuestions, type PlanInput,
} from ".";

const today = "2027-02-12"; // a Friday
const day = (n: number) => addDays(today, n);
type Assignment = PlanInput["assignments"][number];
type Step = PlanInput["steps"][number];
/** [title, minutes, other columns] */
type S = [string, number, Partial<Step>?];
type A = { id: string; due: number; steps: S[] } & Partial<Assignment>;
const done = "2027-02-12T20:00:00Z";

function plan(work: A[], { cap = 150, at = 17 * 60 }: { cap?: number; at?: number } = {}): PlanInput {
  const base = { user_id: "u", created_at: "2027-02-01T00:00:00Z", updated_at: "2027-02-01T00:00:00Z" };
  return {
    today, nowMinutes: at, settings: { daily_cap_minutes: cap, stop_time: "22:00:00" },
    assignments: work.map(({ id, due, steps, ...rest }) => {
      void steps;
      return { ...base, id, title: id, course: "", due_date: day(due), url: null, description: "", feed_uid: null, done_at: null, last_seen_at: null, ask_again_on: null, ...rest };
    }),
    steps: work.flatMap((a) => a.steps.map(([title, minutes, more], position) => ({
      ...base, id: `${a.id}/${title}`, assignment_id: a.id, title, minutes, position, planned_date: null, moved_by_hand: false, done_at: null, done_with_assignment: false, ...more,
    }))),
  };
}
function apply(input: PlanInput): PlanInput {
  const dates = new Map(spreadSteps(input).changes.map((c) => [c.stepId, c.plannedDate]));
  return { ...input, steps: input.steps.map((s) => (dates.has(s.id) ? { ...s, planned_date: dates.get(s.id)! } : s)) };
}
/** Days from today for every step, after spreading. */
const days = (input: PlanInput) => Object.fromEntries(apply(input).steps.map((s) =>
  [s.id, s.planned_date && Math.round((Date.parse(s.planned_date) - Date.parse(today)) / 86_400_000)]));

describe("spreading", () => {
  test("fills the earliest day with room, earliest due date first, keeping steps in order", () => {
    expect(days(plan([
      { id: "essay", due: 6, steps: [["a", 60], ["b", 60], ["c", 60]] },
      { id: "quiz", due: 3, steps: [["a", 50], ["b", 50]] },
    ]))).toEqual({ "quiz/a": 0, "quiz/b": 0, "essay/a": 1, "essay/b": 1, "essay/c": 2 });
  });
  test("a day may be filled exactly to the limit, not one minute more", () => {
    expect(days(plan([{ id: "a", due: 5, steps: [["1", 100], ["2", 50], ["3", 1]] }]))).toEqual({ "a/1": 0, "a/2": 0, "a/3": 1 });
  });
  test("aims for the day before, and uses the due date only when that is full", () => {
    const input = plan([{ id: "a", due: 1, steps: [["1", 100], ["2", 100]] }]);
    expect(days(input)).toEqual({ "a/1": 0, "a/2": 1 });
    expect(spreadSteps(input).misfits).toEqual([]);
  });
  test("work due today goes on today", () => {
    expect(days(plan([{ id: "a", due: 0, steps: [["1", 30]] }]))).toEqual({ "a/1": 0 });
  });
  test("a small later step does not jump ahead of a big earlier one", () => {
    expect(days(plan([
      { id: "a", due: 1, steps: [["1", 120]] },
      { id: "b", due: 5, steps: [["start", 60], ["finish", 25]] },
    ]))).toEqual({ "a/1": 0, "b/start": 1, "b/finish": 1 });
  });
  test("uses an earlier day out of order before saying the work does not fit", () => {
    const input = plan([{ id: "a", due: 1, steps: [["1", 90], ["2", 100], ["3", 55]] }]);
    expect(days(input)).toEqual({ "a/1": 0, "a/2": 1, "a/3": 0 });
    expect(findMisfits(input)).toEqual([]);
  });
  test("finished steps stay and use up room on their day", () => {
    expect(days(plan([{ id: "a", due: 5, steps: [["1", 100, { done_at: done, planned_date: day(0) }], ["2", 60], ["3", 50]] }])))
      .toEqual({ "a/1": 0, "a/2": 1, "a/3": 1 });
  });
  test("steps moved by hand stay, count toward the limit and may go over it", () => {
    const moved = { moved_by_hand: true, planned_date: day(1) };
    const input = plan([
      { id: "a", due: 5, steps: [["1", 100, moved], ["2", 100, moved]] },
      { id: "b", due: 3, steps: [["1", 140], ["2", 20]] },
    ]);
    expect(days(input)).toEqual({ "a/1": 1, "a/2": 1, "b/1": 0, "b/2": 2 });
    expect(minutesPerDay(apply(input))[1]).toEqual({ date: day(1), minutes: 200 });
    expect(findMisfits(input)).toEqual([]);
  });
  test("a hand-moved step is spread again once its day has passed", () => {
    expect(days(plan([{ id: "a", due: 5, steps: [["1", 30, { moved_by_hand: true, planned_date: day(-1) }]] }]))).toEqual({ "a/1": 0 });
  });
  test("missed steps are spread out again and do not all land on the next day", () => {
    const missed = { planned_date: day(-1) };
    expect(days(plan([{ id: "a", due: 6, steps: [["1", 90, missed], ["2", 90, missed], ["3", 90, missed]] }]))).toEqual({ "a/1": 0, "a/2": 1, "a/3": 2 });
  });
  test("after the stop time today has no room, but hand-moved steps stay", () => {
    const work: A[] = [{ id: "a", due: 3, steps: [["1", 30, { planned_date: day(0) }], ["2", 30, { planned_date: day(0), moved_by_hand: true }]] }];
    expect(days(plan(work, { at: 22 * 60 - 1 }))).toEqual({ "a/1": 0, "a/2": 0 });
    expect(days(plan(work, { at: 22 * 60 }))).toEqual({ "a/1": 1, "a/2": 0 });
  });
  test("finished assignments leave the plan and free their room", () => {
    const input = plan([
      { id: "a", due: 1, done_at: done, steps: [["1", 140, { done_at: done, done_with_assignment: true, planned_date: day(0) }], ["open", 50, { planned_date: day(0) }]] },
      { id: "b", due: 5, steps: [["1", 100]] },
    ]);
    expect(days(input)).toEqual({ "a/1": 0, "a/open": 0, "b/1": 0 });
    expect(minutesPerDay(apply(input))[0].minutes).toBe(100);
  });
  test("only reports dates that change", () => {
    expect(spreadSteps(plan([{ id: "a", due: 5, steps: [["1", 30, { planned_date: day(0) }], ["2", 30, { planned_date: day(3) }]] }])).changes)
      .toEqual([{ stepId: "a/2", plannedDate: day(0) }]);
  });
  test("an empty plan is fine", () => {
    expect(spreadSteps(plan([]))).toEqual({ changes: [], misfits: [] });
  });
});

describe("work that is late", () => {
  test("stays in the plan from today on, spread over as many days as it needs, without a warning", () => {
    const input = plan([{ id: "late", due: -3, steps: [["1", 100], ["2", 100], ["3", 100]] }, { id: "b", due: 4, steps: [["1", 50]] }]);
    expect(days(input)).toEqual({ "late/1": 0, "late/2": 1, "late/3": 2, "b/1": 0 });
    expect(findMisfits(input)).toEqual([]);
  });
  test("starts tomorrow after the stop time", () => {
    expect(days(plan([{ id: "late", due: -3, steps: [["1", 100]] }], { at: 23 * 60 }))).toEqual({ "late/1": 1 });
  });
});

describe("work that does not fit", () => {
  test("gets no day, and the warning names it with its minutes", () => {
    const input = plan([{ id: "a", due: 1, steps: [["1", 150], ["2", 150], ["3", 40]] }]);
    expect(days(input)).toEqual({ "a/1": 0, "a/2": 1, "a/3": null });
    expect(findMisfits(input)).toEqual([{ assignmentId: "a", title: "a", dueDate: day(1), minutesOver: 40 }]);
    expect(explainMisfit(apply(input), findMisfits(input)[0])).toEqual({
      reason: "a is due tomorrow and every day before it is full.", steps: [{ id: "a/3", title: "3", minutes: 40 }],
    });
  });
  test("adds up the steps of one assignment and lists each assignment once", () => {
    const input = plan([{ id: "a", due: 0, steps: [["1", 150], ["2", 20], ["3", 30]] }, { id: "b", due: 0, steps: [["1", 10]] }]);
    expect(findMisfits(input).map((m) => [m.assignmentId, m.minutesOver])).toEqual([["a", 50], ["b", 10]]);
    expect(explainMisfit(apply(input), findMisfits(input)[1]).reason).toBe("b is due today and today is full.");
  });
  test("a step longer than the daily limit is never lost, also when it is late", () => {
    for (const due of [10, -2]) {
      const input = plan([{ id: "a", due, steps: [["huge", 200], ["small", 20]] }]);
      expect(days(input)).toEqual({ "a/huge": null, "a/small": 0 });
      expect(findMisfits(input)[0].minutesOver).toBe(200);
      expect(explainMisfit(apply(input), findMisfits(input)[0]).reason).toContain("“huge” takes longer than your daily limit of 150 minutes.");
    }
  });
  test("work due today after the stop time does not fit", () => {
    const input = plan([{ id: "a", due: 0, steps: [["1", 25]] }], { at: 23 * 60 });
    expect(days(input)).toEqual({ "a/1": null });
    expect(explainMisfit(apply(input), findMisfits(input)[0]).reason).toBe("a is due today and it is past 10 PM.");
  });
  test("a step moved by hand past the due date stays there and is named", () => {
    const input = plan([{ id: "a", due: 2, steps: [["1", 25, { moved_by_hand: true, planned_date: day(4) }], ["2", 30]] }]);
    expect(days(input)).toEqual({ "a/1": 4, "a/2": 2 });
    expect(findMisfits(input)[0].minutesOver).toBe(25);
    expect(explainMisfit(apply(input), findMisfits(input)[0])).toEqual({
      reason: "a is due Sunday, but you moved part of it to a later day.", steps: [{ id: "a/1", title: "1", minutes: 25 }],
    });
  });
  test("work with every step done is not a problem", () => {
    const input = plan([{ id: "a", due: 0, steps: [["1", 200, { done_at: done, planned_date: day(0) }]] }, { id: "none", due: -1, steps: [] }]);
    expect(spreadSteps(input)).toEqual({ changes: [], misfits: [] });
  });
});

test("made-up plans of every kind: stable, within the limit, nothing lost, and the saved plan agrees", () => {
  let seed = 7;
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 400; round++) {
    const input = plan(Array.from({ length: 1 + random(9) }, (_, i) => ({
      id: `a${i}`, due: random(12) - 3, done_at: random(8) === 0 ? done : null,
      steps: Array.from({ length: random(5) }, (_, n): S => [String(n), 5 + random(90), {
        planned_date: random(3) ? day(random(10) - 3) : null, moved_by_hand: random(4) === 0, done_at: random(4) === 0 ? done : null,
      }]),
    })), { cap: 40 + random(120), at: random(4) === 0 ? 1380 : 600 });
    const saved = apply(input);
    const first = spreadSteps(input);
    expect(spreadSteps(saved)).toEqual({ changes: [], misfits: first.misfits });
    expect(findMisfits(saved)).toEqual(first.misfits);

    const open = saved.steps.filter((s) => !s.done_at && !saved.assignments.find((a) => a.id === s.assignment_id)!.done_at);
    for (const s of open) {
      if (s.planned_date) expect(s.planned_date >= today).toBe(true);
      else expect(first.misfits.some((m) => m.assignmentId === s.assignment_id)).toBe(true);
    }
    const named = first.misfits.flatMap((m) => explainMisfit(saved, m).steps);
    expect(named.reduce((sum, s) => sum + s.minutes, 0)).toBe(first.misfits.reduce((sum, m) => sum + m.minutesOver, 0));
    // Days the app filled itself stay within the limit.
    for (const { plannedDate } of first.changes) {
      if (!plannedDate) continue;
      const total = saved.steps.filter((s) => s.planned_date === plannedDate && (s.done_at ? !s.done_with_assignment : open.includes(s))).reduce((sum, s) => sum + s.minutes, 0);
      expect(total).toBeLessThanOrEqual(saved.settings.daily_cap_minutes);
    }
  }
});

describe("today and the week", () => {
  const work: A[] = [
    { id: "econ", due: 2, steps: [["first", 25, { done_at: done, planned_date: day(0) }], ["rest", 35, { planned_date: day(0) }]] },
    { id: "math", due: 1, steps: [["review", 25, { planned_date: day(0) }], ["quiz", 30, { planned_date: day(1) }]] },
  ];
  test("today's summary keeps finished steps in place and picks the first open one", () => {
    const summary = summarizeToday(plan(work));
    expect(summary.steps.map((s) => s.step.id)).toEqual(["math/review", "econ/first", "econ/rest"]);
    expect(summary).toMatchObject({ minutesLeft: 60, minutesDone: 25, minutesPlanned: 85, pastStopTime: false });
    expect(summary.next?.step.id).toBe("math/review");
  });
  test("nothing today", () => {
    expect(summarizeToday(plan([]))).toEqual({ steps: [], minutesLeft: 0, minutesDone: 0, minutesPlanned: 0, next: null, pastStopTime: false });
    expect(nextAfterToday(plan([]))).toBeNull();
  });
  test("seven days with their minutes, today first", () => {
    expect(minutesPerDay(plan(work)).map((d) => d.minutes)).toEqual([85, 30, 0, 0, 0, 0, 0]);
    expect(minutesPerDay(plan([])).map((d) => d.date)).toEqual([0, 1, 2, 3, 4, 5, 6].map(day));
  });
  test("counts the steps the stop time moved ahead", () => {
    const late = apply(plan(work, { at: 22 * 60 + 5 }));
    expect(summarizeToday(late)).toMatchObject({ minutesLeft: 0, pastStopTime: true });
    expect(movedAtStopTime(late)).toBe(3);
    expect(movedAtStopTime(plan(work))).toBe(0);
    expect(nextAfterToday(late)?.step.id).toBe("math/review");
  });
  test("asks about past-due work, oldest first, and not again before the chosen day", () => {
    const input = plan([
      { id: "today", due: 0, steps: [] }, { id: "newer", due: -1, steps: [] }, { id: "older", due: -5, steps: [], ask_again_on: day(0) },
      { id: "asked", due: -2, steps: [], ask_again_on: day(1) }, { id: "finished", due: -2, steps: [], done_at: done },
    ]);
    expect(turnInQuestions(input).map((a) => a.id)).toEqual(["older", "newer"]);
  });
});

test("starter steps come from the title", () => {
  const minutes = (title: string) => starterStepsFor(title).map((s) => s.minutes);
  expect(minutes("HOMEWORK 4")).toEqual([25, 35]);
  expect(starterStepsFor("Chapter 5 Quiz")).toEqual([{ title: "Review the chapter", minutes: 25 }, { title: "Take the quiz", minutes: 30 }]);
  expect(minutes("Week 2 discussion")).toEqual([15, 30]);
  expect(starterStepsFor("Essay")).toEqual([{ title: "Start it", minutes: 25 }, { title: "Finish it", minutes: 35 }]);
});

test("words for days", () => {
  expect([0, 1, -1, 6, 7, -6, -7].map((n) => dayWord(day(n), today))).toEqual(["today", "tomorrow", "yesterday", "Thursday", "Feb 19", "Saturday", "Feb 5"]);
  expect([1, 2, -2].map((n) => dueWords(day(n), today))).toEqual(["due Sat", "due Sun", "was due Wed"]);
  expect(["Start it", "SQL practice"].map(midSentence)).toEqual(["start it", "SQL practice"]);
});
