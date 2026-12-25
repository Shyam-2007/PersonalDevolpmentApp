import { describe, expect, test } from "vitest";
import { addDays } from "@/lib/dates";
import {
  boardCounts, boardGroups, carriedOver, checklistDates, draftDate, findNext, finishedInWeek, fittingRole, goalChange, goalNumbersIn, handOverHint, handoverFile,
  isReviewDue, keepGoalNumbers, makeChecklist, money, moveChecklist, nextReviewDate, spreadPassed, splitEvents, splitMeetings, summarizeHonors, termOf, weekToReview,
  weekWords, whoToAsk, withGoalNumbers, withoutGoalNumbers, type ClubEvent, type Goal, type HandoverNote, type HonorsInput, type Meeting, type Person, type Review, type Role, type Task,
} from ".";

const today = "2027-02-12"; // A Friday.
const day = (n: number) => addDays(today, n);
const row = { user_id: "u", created_at: "2027-01-01T00:00:00Z", updated_at: "2027-01-01T00:00:00Z" };
let count = 0;
const id = () => `id-${++count}`;

const person = (role: Role, more: Partial<Person> = {}): Person => ({ ...row, id: role, name: "", role, lead_id: null, active: true, position: 0, ...more });
const people: Person[] = [
  person("vice_president"), person("secretary"), person("secondary_secretary", { lead_id: "secretary" }), person("treasurer"),
  person("secondary_treasurer", { lead_id: "treasurer" }), person("pr_manager"),
  person("pr_assistant", { id: "pr-1", lead_id: "pr_manager" }), person("pr_assistant", { id: "pr-2", lead_id: "pr_manager" }),
];
const without = (role: Role) => people.map((p) => (p.role === role ? { ...p, active: false } : p));
const task = (title: string, more: Partial<Task> = {}): Task => ({
  ...row, id: id(), title, owner_kind: "me", person_id: null, due_date: day(5), event_id: null, meeting_id: null, goal_id: null, done_at: null, keep_until: null, position: 0, ...more,
});
const by = (personId: string) => ({ owner_kind: "person" as const, person_id: personId });
const goal = (more: Partial<Goal> = {}): Goal => ({
  ...row, id: id(), term: "Spring", title: "Reach more people", measured: true, target_number: 120, current_number: 42, unit: "people", done_at: null, position: 1, snoozed_until: null, ...more,
});
const meeting = (date: string, more: Partial<Meeting> = {}): Meeting => ({ ...row, id: id(), date, agenda: "", notes: "", ...more });
const event = (date: string, more: Partial<ClubEvent> = {}): ClubEvent => ({ ...row, id: id(), title: "Community night", date, budget: 300, spent: 45, notes: "", ...more });
const review = (week_start: string, reviewed_on: string, more: Partial<Review> = {}): Review => ({ ...row, id: id(), week_start, reviewed_on, moved: "", stuck: "", hand_off: "", ...more });
/** Reviewed last Sunday, with one measured goal and nothing else: "nothing needs you now". */
const input = (more: Partial<HonorsInput> = {}): HonorsInput => ({
  today, goals: [goal()], people, events: [], meetings: [], tasks: [], reviews: [review("2027-02-01", "2027-02-07")], ...more,
});
const key = (more: Partial<HonorsInput>) => findNext(input(more)).next.key;

describe("next action, in order", () => {
  const everything: Partial<HonorsInput> = {
    today: "2027-02-14", // A Sunday, so the review is due.
    goals: [goal({ measured: false, title: "Build software for the program" })],
    tasks: [task("Mine, late", { due_date: day(-1) }), task("Theirs, late", { due_date: day(-3), ...by("secretary") }), task("Mine, later", { due_date: day(9) })],
    meetings: [meeting(day(3))],
  };
  test("each rule wins only when the ones before it do not match", () => {
    const steps: Partial<HonorsInput>[] = [{ ...everything, goals: [] }, everything];
    const tasks = everything.tasks!;
    steps.push({ ...everything, tasks: tasks.slice(1) });
    steps.push({ ...everything, tasks: tasks.slice(2) });
    steps.push({ ...everything, tasks: tasks.slice(2), meetings: [] });
    steps.push({ ...everything, tasks: tasks.slice(2), meetings: [], today: day(1) });
    steps.push({ ...everything, tasks: [], meetings: [], today: day(1) });
    steps.push({ ...everything, tasks: [], meetings: [], today: day(1), goals: [goal()] });
    expect(steps.map(key)).toEqual(["no-goals", "own-overdue-task", "check-in", "meeting-agenda", "weekly-review", "own-next-task", "goal-measure", "nothing"]);
  });
  test("no goals yet", () => {
    expect(findNext(input({ goals: [] })).next).toMatchObject({ title: "Pick 3 things to achieve this term", buttonLabel: "Pick goals", done: false });
    // Goals that are all finished are not "no goals yet".
    expect(key({ goals: [goal({ done_at: "2027-02-10T20:00:00Z" })] })).toBe("nothing");
  });
  test("the oldest of Shyam's overdue tasks comes first, and one due today is not overdue", () => {
    const night = event(day(21));
    const found = findNext(input({ events: [night], tasks: [task("Newer", { due_date: day(-1) }), task("Older", { due_date: day(-2), event_id: night.id })] }));
    expect(found).toMatchObject({ next: { title: "Older", detail: "Two days past its date. Part of Community night." }, task: { title: "Older" } });
    expect(findNext(input({ tasks: [task("Now", { due_date: today })] })).next).toMatchObject({ key: "own-next-task", detail: "Due today." });
    expect(key({ tasks: [task("Done", { due_date: day(-2), done_at: "2027-02-11T20:00:00Z" })] })).toBe("nothing");
  });
  test("checks in with a lead, and with the lead of an assistant, never the assistant", () => {
    const title = (list: Person[], personId: string) => findNext(input({ people: list, tasks: [task("Book the room", { due_date: day(-2), ...by(personId) })] })).next.title;
    expect(title(people, "secretary")).toBe("Check in with the Secretary about “Book the room”");
    expect(title(people, "secondary_secretary")).toBe("Check in with the Secretary about “Book the room”");
    const named = people.map((p) => ({ ...p, name: p.role === "pr_manager" ? "Robin Example" : p.id === "pr-1" ? "Sam Sample" : "" }));
    expect(title(named, "pr-1")).toBe("Check in with Robin Example about “Book the room”");
    // Backed up by someone else than usual.
    expect(title(people.map((p) => (p.id === "pr-1" ? { ...p, lead_id: "treasurer" } : p)), "pr-1")).toContain("the Treasurer");
    // The lead is away, so the Vice President covers.
    expect(whoToAsk(people[6], without("pr_manager"))).toBe("the Vice President");
  });
  test("an overdue task that nobody active holds needs an owner", () => {
    const late = task("Find a photographer", { due_date: day(-1), owner_kind: "unassigned" });
    expect(findNext(input({ tasks: [late] })).next).toMatchObject({ key: "assign-overdue-task", title: "Find someone for “Find a photographer”", detail: "One day past its date." });
    expect(key({ people: without("secretary"), tasks: [task("Late", { due_date: day(-1), ...by("secretary") })] })).toBe("assign-overdue-task");
  });
  test("a meeting without an agenda counts from today to 3 days ahead", () => {
    expect([0, 3, 4, -1].map((n) => key({ meetings: [meeting(day(n))] }))).toEqual(["meeting-agenda", "meeting-agenda", "nothing", "nothing"]);
    expect(key({ meetings: [meeting(day(3), { agenda: "Plan" })] })).toBe("nothing");
    expect(findNext(input({ meetings: [meeting(day(3))] })).next).toMatchObject({
      title: "Write Monday’s meeting agenda", detail: "Meeting on Monday, Feb 15. About 10 min.", minutes: 10, href: "/honors/meetings",
    });
    expect(findNext(input({ meetings: [meeting(day(1))] })).next.title).toBe("Write tomorrow’s meeting agenda");
  });
  test("Shyam's next task goes by due date, with undated ones last", () => {
    expect(findNext(input({ tasks: [task("No date", { due_date: null }), task("Later", { due_date: day(9) }), task("Sooner", { due_date: day(4) })] })).next)
      .toMatchObject({ title: "Sooner", detail: "Due Tuesday, Feb 16." });
    expect(findNext(input({ tasks: [task("No date", { due_date: null })] })).next).toMatchObject({ title: "No date", detail: "No date set." });
    expect(key({ tasks: [task("Theirs", by("secretary"))] })).toBe("nothing");
  });
  test("a goal without a measure can be snoozed until its date", () => {
    const at = (snoozed_until: string | null) => key({ goals: [goal({ measured: false, snoozed_until })] });
    expect([null, today, day(1)].map(at)).toEqual(["goal-measure", "goal-measure", "nothing"]);
  });
  test("nothing to do names the next dated thing", () => {
    const next = (more: Partial<HonorsInput>) => findNext(input(more)).next;
    expect(next({})).toMatchObject({ title: "Nothing needs you now", detail: "Next: weekly review on Sunday.", done: true, buttonLabel: null });
    expect(next({ meetings: [meeting(day(1), { agenda: "Plan" })] }).detail).toBe("Next: meeting tomorrow.");
    expect(next({ events: [event(today)] }).detail).toBe("Next: Community night today.");
  });
});

describe("progress", () => {
  const progress = (goals: Goal[]) => summarizeHonors(input({ goals })).progress;
  test("comes from the first active goal", () => {
    expect(progress([goal()])).toEqual({ value: 0.35, text: "42 of 120 people reached" });
    expect(progress([goal({ done_at: "2027-02-10T20:00:00Z" }), goal({ title: "Remove barriers", target_number: 5, current_number: 2, unit: "removed" })])).toEqual({ value: 0.4, text: "2 of 5 removed" });
    expect(progress([goal({ current_number: 200 })])?.value).toBe(1);
  });
  test("without a number, without goals and with all finished", () => {
    expect(progress([goal({ measured: false, target_number: null })])).toEqual({ value: 0, text: "Reach more people: no measure yet" });
    expect(progress([goal({ target_number: null })])).toEqual({ value: 0, text: "Reach more people: not done yet" });
    expect(progress([])).toBeNull();
    expect(progress([goal({ done_at: "2027-02-10T20:00:00Z" })])).toEqual({ value: 1, text: "Term goal finished" });
  });
});

describe("event checklist", () => {
  test("counts back from the day, with owners by role", () => {
    const list = makeChecklist(day(63), today, people);
    expect(list.map((t) => t.due_date)).toEqual(["2027-03-19", "2027-03-19", "2027-03-26", "2027-04-02", "2027-04-09", "2027-04-14", "2027-04-14", "2027-04-16", "2027-04-18", "2027-04-18"]);
    expect(list.map((t) => t.person_id)).toEqual([null, "treasurer", "secretary", "pr_manager", "vice_president", "pr_manager", "vice_president", "vice_president", "treasurer", "secretary"]);
    expect(list[0].owner_kind).toBe("me");
  });
  test("goes to Not assigned when nobody active holds the role", () => {
    const list = makeChecklist(day(63), today, without("treasurer"));
    expect(list.filter((t) => t.owner_kind === "unassigned").map((t) => t.title)).toEqual(["Set the budget", "Record spending"]);
    expect(makeChecklist(day(63), today, []).filter((t) => t.owner_kind === "person")).toEqual([]);
  });
  test("exactly 28 days ahead changes nothing, 27 moves only the first two", () => {
    expect(checklistDates(day(28), today).slice(0, 3)).toEqual([today, today, day(7)]);
    expect(checklistDates(day(27), today).slice(0, 3)).toEqual([today, day(3), day(6)]);
  });
  test("short notice spreads what has passed from today to the next date, never all on today", () => {
    // 10 days ahead: 28, 28, 21 and 14 days before have passed, and the next date is in 3 days.
    expect(checklistDates(day(10), today)).toEqual([0, 0, 1, 2, 3, 8, 8, 10, 12, 12].map(day));
    // An event tomorrow has one day of room.
    expect(checklistDates(day(1), today)).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 3, 3].map(day));
    expect(spreadPassed([], today)).toEqual([]);
    expect(spreadPassed([day(-3), day(-2)], today)).toEqual([today, today]);
  });
  test("moving the event moves open tasks, and an earlier date spreads them again", () => {
    const tasks = [task("Done", { due_date: day(-7), done_at: "2027-02-05T20:00:00Z" }), task("A", { due_date: day(0) }), task("B", { due_date: day(7) }), task("C", { due_date: day(14) }), task("Undated", { due_date: null })];
    const dates = (to: string) => moveChecklist(tasks, day(21), to, today).map((t) => t.due_date);
    expect(dates(day(28))).toEqual([day(7), day(14), day(21)]);
    expect(dates(day(11))).toEqual([today, day(2), day(4)]);
    expect(dates(day(21))).toEqual([]);
  });
  test("events split into nearest, later and past", () => {
    const events = [event(day(63)), event(day(-14)), event(today), event(day(-1))];
    const { nearest, later, past } = splitEvents(events, today);
    expect([nearest?.date, later.map((e) => e.date), past.map((e) => e.date)]).toEqual([today, [day(63)], [day(-1), day(-14)]]);
  });
});

describe("board", () => {
  const tasks = [
    task("Mine"), task("Done", { done_at: "2027-02-10T20:00:00Z" }), task("VP", by("vice_president")), task("PR", by("pr_manager")), task("Poster", by("pr-1")),
    task("Loose", { owner_kind: "unassigned" }), task("Left behind", by("secondary_treasurer")),
  ];
  test("groups in order, with a lead's count including assistants", () => {
    const groups = boardGroups(tasks, people);
    expect(groups.map((g) => [g.title, g.tasks.length])).toEqual([["Not assigned", 1], ["You", 1], ["Vice President", 1], ["Secretary", 0], ["Treasurer", 1], ["PR manager", 2]]);
    expect(groups.map((g) => g.detail)).toEqual(["", "", "", "With the secondary secretary", "With the secondary treasurer", "With two PR assistants"]);
    expect(boardCounts(groups).map((g) => g.title)).toEqual(["You", "PR manager", "Vice President", "Treasurer", "Secretary", "Not assigned"]);
  });
  test("follows who backs up whom, names and inactive people", () => {
    const changed = people.map((p) => (p.id === "pr-1" ? { ...p, lead_id: "secretary", name: "Sam Sample" } : p.id === "secretary" ? { ...p, name: "Robin Example" } : p.role === "secondary_treasurer" ? { ...p, active: false } : p));
    const groups = boardGroups(tasks, changed);
    expect(groups.map((g) => g.tasks.length)).toEqual([2, 1, 1, 1, 0, 1]);
    expect(groups[3].detail).toBe("Robin Example, with Sam Sample and the secondary secretary");
    expect(groups[4].detail).toBe("");
  });
});

describe("hand-over hint", () => {
  const mine = (n: number, more: Partial<Task> = {}) => Array.from({ length: n }, (_, i) => task(`Mine ${i}`, { due_date: day(i), ...more }));
  const theirs = (n: number) => Array.from({ length: n }, () => task("Theirs", by("vice_president")));
  const hint = (tasks: Task[], list = people) => handOverHint(tasks, list, today);
  test("needs more than a third of the open tasks, and at least 3", () => {
    expect(hint([...mine(4), ...theirs(8)])).toBeNull(); // Exactly a third.
    expect(hint([...mine(4), ...theirs(7)])).toMatchObject({ held: 4, open: 11 });
    expect(hint(mine(2))).toBeNull();
    expect(hint(mine(3))).toMatchObject({ held: 3, open: 3 });
    // Finished tasks count on neither side.
    expect(hint([...mine(4), ...theirs(7), ...theirs(9).map((t) => ({ ...t, done_at: "2027-02-10T20:00:00Z" }))])).not.toBeNull();
  });
  test("suggests the latest due date that is not linked to a term goal", () => {
    const tasks = [task("Goal work", { due_date: day(20), goal_id: "g" }), task("Update the member list", { due_date: day(13) }), task("Order name tags", { due_date: day(10) }), task("No date", { due_date: null })];
    expect(hint(tasks)?.title).toBe("Hand “Update the member list” to the Secretary?");
    expect(hint(mine(3, { goal_id: "g" }))).toBeNull();
    expect(hint(mine(3, { due_date: null }))).not.toBeNull();
  });
  test("matches the role by simple words", () => {
    const titles = ["Plan the budget", "Update the member list", "Book a room", "Send the notes", "Draft the poster", "Post on the club page", "Order name tags", "Visit two classes"];
    expect(titles.map(fittingRole)).toEqual(["treasurer", "secretary", "secretary", "secretary", "pr_manager", "pr_manager", "vice_president", "vice_president"]);
  });
  test("goes to another active lead when nobody holds the role", () => {
    const tasks = mine(3).map((t) => ({ ...t, title: "Update the list" }));
    expect(hint(tasks, without("secretary"))?.person.role).toBe("vice_president");
    expect(hint(tasks, [])).toBeNull();
  });
  test("Not now hides every hint that day, and that task for 7 days", () => {
    const tasks = mine(4);
    tasks[3].keep_until = day(7); // Tapped today.
    expect(hint(tasks)).toBeNull();
    const on = (n: number) => handOverHint(tasks, people, day(n))?.task.title;
    expect([1, 6, 7].map(on)).toEqual(["Mine 2", "Mine 2", "Mine 3"]);
    // Ticking the task off does not bring another hint back the same day.
    expect(hint([{ ...tasks[3], done_at: "2027-02-12T20:00:00Z" }, ...mine(4)])).toBeNull();
  });
});

describe("weekly review", () => {
  const last = [review("2027-02-01", "2027-02-07")];
  test("is due on Sunday, or more than 7 days after the last one", () => {
    expect(isReviewDue(last, "2027-02-13")).toBe(false);
    expect(isReviewDue(last, "2027-02-14")).toBe(true);
    const wednesday = [review("2027-02-01", "2027-02-03")];
    expect([isReviewDue(wednesday, "2027-02-10"), isReviewDue(wednesday, "2027-02-11")]).toEqual([false, true]);
    // Done early this week, so Sunday stays quiet.
    expect(isReviewDue([review("2027-02-08", "2027-02-12")], "2027-02-14")).toBe(false);
    // Before the first review only Sunday asks.
    expect([isReviewDue([], "2027-02-13"), isReviewDue([], "2027-02-14")]).toEqual([false, true]);
  });
  test("a draft does not count as reviewed", () => {
    const draft = review("2027-02-08", draftDate("2027-02-08"));
    expect(isReviewDue([...last, draft], "2027-02-14")).toBe(true);
  });
  test("next date and which week", () => {
    expect(nextReviewDate(last, today)).toBe("2027-02-14");
    expect(nextReviewDate([review("2027-02-08", "2027-02-14")], "2027-02-14")).toBe("2027-02-21");
    expect(weekToReview(last, today)).toBe("2027-02-08");
    expect(["2027-02-15", "2027-02-17", "2027-02-18"].map((d) => weekToReview(last, d))).toEqual(["2027-02-08", "2027-02-08", "2027-02-15"]);
    expect(weekToReview([], "2027-02-15")).toBe("2027-02-15");
    expect(weekWords("2027-02-08")).toBe("Feb 8 to 14");
    expect(weekWords("2027-02-22")).toBe("Feb 22 to 28");
    expect(weekWords("2027-03-29")).toBe("Mar 29 to Apr 4");
  });
  test("counts tasks finished Monday to Sunday, in Los Angeles", () => {
    const done = ["2027-02-08T07:59:00Z", "2027-02-08T08:00:00Z", "2027-02-15T07:59:00Z", "2027-02-15T08:00:00Z"].map((done_at) => task("x", { done_at }));
    expect(finishedInWeek([...done, task("open")], "2027-02-08")).toBe(2);
  });
  test("goal changes compare with the numbers saved with the last review", () => {
    const text = withGoalNumbers("Two visits.", [goal({ title: "Reach; more [people]", current_number: 28 }), goal({ title: "Barriers", current_number: 2.5 }), goal({ measured: false })]);
    expect(text).toBe("Two visits.\n\n[Goal numbers that day: Reach more people 28; Barriers 2.5]");
    expect(withoutGoalNumbers(text)).toBe("Two visits.");
    expect(goalNumbersIn(text)).toEqual(new Map([["Reach more people", 28], ["Barriers", 2.5]]));
    expect(keepGoalNumbers(text, "Three.")).toBe("Three.\n\n[Goal numbers that day: Reach more people 28; Barriers 2.5]");
    const reviews = [review("2027-02-01", "2027-02-07", { moved: text })];
    const change = (g: Partial<Goal>) => goalChange(goal(g), reviews, "2027-02-08");
    expect(change({})).toBe("42 of 120, up 14");
    expect(change({ current_number: 28 })).toBe("28 of 120, no change");
    expect(change({ current_number: 20 })).toBe("20 of 120, down 8");
    expect(change({ title: "New goal" })).toBe("42 of 120 people");
    expect(change({ measured: false })).toBe("No change");
    expect(change({ done_at: "2027-02-10T20:00:00Z" })).toBe("Finished this week");
    expect(withGoalNumbers("", [])).toBe("");
  });
});

test("meetings split by date, and open items keep carrying over", () => {
  const [old, last, next] = [meeting(day(-25)), meeting(day(-11)), meeting(today)];
  expect(splitMeetings([next, old, last, meeting(day(9))], today)).toMatchObject({ next: { id: next.id }, recent: { id: last.id }, earlier: [{ id: old.id }], later: [{ date: day(9) }] });
  const tasks = [task("From last", { meeting_id: last.id }), task("From before", { meeting_id: old.id }), task("Done", { meeting_id: last.id, done_at: "2027-02-10T20:00:00Z" }), task("New", { meeting_id: next.id }), task("No meeting")];
  const carried = carriedOver(next, [old, last, next], tasks);
  expect(carried.tasks.map((t) => t.title)).toEqual(["From last", "From before"]);
  expect(carried.from.map((m) => m.id)).toEqual([old.id, last.id]);
});

test("the handover file reads as plain text", () => {
  const social = event("2027-01-29", { title: "Welcome social", budget: 200, spent: 180 });
  const note = (title: string, more: Partial<HandoverNote>): HandoverNote => ({ ...row, id: id(), title, event_id: null, worked: "", change: "", details: "", ...more });
  expect(handoverFile([note("Welcome social", { event_id: social.id, worked: "Food by the door.", change: "Sign-ups earlier." }), note("Booking a room", { details: "Use the form." })], [social], today)).toBe(`HONORS CLUB HANDOVER NOTES
2 notes, newest first. Saved Friday, February 12, 2027.


Welcome social
--------------

Event: Welcome social, Friday, January 29, 2027, spent $180 of $200

What worked:
Food by the door.

What to change:
Sign-ups earlier.


Booking a room
--------------

Details:
Use the form.
`);
});

test("small words", () => {
  expect([money(1234), money(8.5), money(0)]).toEqual(["$1,234", "$8.50", "$0"]);
  expect(["2027-01-10", "2027-05-31", "2027-06-01", "2027-08-01", "2026-12-14", "2026-12-15"].map(termOf)).toEqual(["Spring", "Spring", "Summer", "Fall", "Fall", "Spring"]);
});
