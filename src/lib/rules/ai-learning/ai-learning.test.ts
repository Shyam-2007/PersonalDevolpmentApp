import { describe, expect, test } from "vitest";
import type { WeekPlan } from "@/lib/time-budget";
import {
  comesBackOn, expectedFinish, isVideo, midSentence, pathCount, planConcepts, resourceDone, safeUrl, sourceName, summarizeAi, topic, tryDone,
  weekRange, weeksAgo, type AiInput, type Concept, type Explanation, type Project,
} from ".";

const today = "2027-02-12"; // a Friday, in the week of Monday Feb 8
const base = { user_id: "u", created_at: "2027-01-01T00:00:00Z", updated_at: "2027-01-01T00:00:00Z" };
const done = "2027-02-09T20:00:00Z";
type C = Partial<Concept> & { answers?: [date: string, result: "clear" | "not_yet" | null][] };
/** Concepts named A, B, C … in path order. */
function make(list: C[], { on = today, heavy = false, projects = [] as Partial<Project>[] } = {}): AiInput {
  const ids = list.map((_, i) => String.fromCharCode(65 + i));
  return {
    today: on,
    concepts: list.map(({ answers, ...c }, i) => {
      void answers;
      return {
        ...base, id: ids[i], stage: 1, position: i + 1, title: `Idea ${ids[i]}`, resource_title: `Resource number ${ids[i]}`, resource_url: "https://www.3blue1brown.com/x",
        try_this: "Do it by hand", status: "waiting", started_on: null, resource_done_at: null, tried_at: null, review_on: null, ...c,
      };
    }),
    explanations: list.flatMap((c, i) => (c.answers ?? []).map(([date, result], n): Explanation =>
      ({ ...base, id: `${ids[i]}${n}`, concept_id: ids[i], date, text: "words", result }))),
    projects: projects.map((p, i) => ({
      ...base, id: `p${i}`, title: "Sorter", goal: "Sort foods.", status: "active", monthly: true, started_on: "2027-02-03", finished_on: null,
      latest_note: "", built: "", broke: "", learned: "", url: null, ...p,
    })),
    week: { mode: heavy ? "heavy" : "normal", heavyDailyMinutes: 10 } as WeekPlan,
  };
}
const active = (more: C = {}): C => ({ status: "active", started_on: "2027-02-08", ...more });
const clear = (date: string, started = date): C => ({ status: "clear", started_on: started, resource_done_at: done, tried_at: done, answers: [[date, "clear"]] });
const review = (since: string, back: string): C => ({ status: "review", started_on: since, review_on: back, resource_done_at: done, tried_at: done, answers: [[since, "not_yet"]] });
const next = (input: AiInput) => summarizeAi(input).next;
const thisWeek = (input: AiInput) => planConcepts(input).concept?.id ?? null;

describe("which concept is this week's", () => {
  test("a first visit shows the first concept before anything is saved", () => {
    expect(planConcepts(make([{}, {}]))).toMatchObject({ concept: { id: "A" }, answered: false, returning: [], blocked: false });
  });
  test("stage comes before position", () => {
    expect(thisWeek(make([{ stage: 2, position: 1 }, { stage: 1, position: 9 }]))).toBe("B");
  });
  test("an unfinished concept carries over for weeks, and nothing calls it late", () => {
    const input = make([active(), {}], { on: "2027-03-03" });
    expect(thisWeek(input)).toBe("A");
    expect(JSON.stringify(summarizeAi(input))).not.toMatch(/late|overdue|missed|behind/i);
  });
  test("the next concept waits until Monday", () => {
    const list = [clear("2027-02-09"), {}];
    expect(planConcepts(make(list, { on: "2027-02-14" }))).toMatchObject({ concept: { id: "A" }, answered: true });
    expect(planConcepts(make(list, { on: "2027-02-15" }))).toMatchObject({ concept: { id: "B" }, answered: false });
  });
  test("a carried-over concept finished this week is this week's concept", () => {
    expect(planConcepts(make([clear("2027-02-09", "2027-01-25"), {}]))).toMatchObject({ concept: { id: "A" }, answered: true });
  });
  test("a skipped concept gives its place to the next one", () => {
    expect(thisWeek(make([{ status: "skipped", started_on: "2027-02-08" }, {}]))).toBe("B");
  });
  test("a concept brought back after skipping counts as new, whatever was answered before", () => {
    const input = make([{ ...clear("2027-02-10", "2027-02-08"), answers: [["2027-01-13", "not_yet"], ["2027-02-10", "clear"]] }, {}]);
    expect(planConcepts(input)).toMatchObject({ concept: { id: "A" }, answered: true, returning: [] });
  });
});

describe("coming back after Not yet", () => {
  test("on the next Monday, from any day of the week", () => {
    expect(["2027-02-08", "2027-02-12", "2027-02-14"].map(comesBackOn)).toEqual(["2027-02-15", "2027-02-15", "2027-02-15"]);
    expect(comesBackOn("2027-02-15")).toBe("2027-02-22");
  });
  test("not on Sunday, but on Monday beside the new concept", () => {
    const list = [review("2027-02-10", "2027-02-15"), {}];
    expect(planConcepts(make(list, { on: "2027-02-14" }))).toMatchObject({ concept: { id: "A" }, answered: true, returning: [] });
    expect(planConcepts(make(list, { on: "2027-02-15" }))).toMatchObject({ concept: { id: "B" }, returning: [{ concept: { id: "A" }, since: "2027-02-10", answered: false }] });
  });
  test("still there weeks later", () => {
    expect(planConcepts(make([review("2027-01-20", "2027-01-25"), {}])).returning).toHaveLength(1);
  });
  test("explaining it again does not use up the week's new concept", () => {
    const again = { ...clear("2027-02-03"), answers: [["2027-02-03", "not_yet"], ["2027-02-09", "clear"]] } as C;
    expect(planConcepts(make([again, {}]))).toMatchObject({ concept: { id: "B" }, answered: false, returning: [{ answered: true }] });
  });
  test("explaining a clear one again from the path changes nothing about the week", () => {
    const again = { ...clear("2027-01-20"), answers: [["2027-01-20", "clear"], ["2027-02-09", "clear"]] } as C;
    expect(planConcepts(make([again, {}]))).toMatchObject({ concept: { id: "B" }, answered: false, returning: [] });
  });
});

describe("two waiting to come back", () => {
  const two = [review("2027-01-27", "2027-02-01"), review("2027-02-03", "2027-02-08")];
  test("one lets a new concept start, two do not", () => {
    expect(planConcepts(make([two[0], {}]))).toMatchObject({ concept: { id: "B" }, blocked: false });
    expect(planConcepts(make([...two, {}]))).toMatchObject({ concept: null, blocked: true });
  });
  test("still no new one that week after one is explained", () => {
    const one = { ...two[0], status: "clear", review_on: null, answers: [["2027-01-27", "not_yet"], ["2027-02-09", "clear"]] } as C;
    expect(planConcepts(make([one, two[1], {}]))).toMatchObject({ concept: null, blocked: true });
    expect(planConcepts(make([one, two[1], {}], { on: "2027-02-15" }))).toMatchObject({ concept: { id: "C" }, blocked: false });
  });
  test("a concept that was already started goes on", () => {
    expect(planConcepts(make([...two, active()]))).toMatchObject({ concept: { id: "C" }, blocked: false });
  });
});

describe("next action, first match wins", () => {
  const project = [{}];
  test("1. a concept that came back", () => {
    const back = { ...review("2027-02-03", "2027-02-08"), resource_title: "Gradient descent" };
    expect(next(make([back, active()], { projects: project }))).toMatchObject({
      key: "again", title: "Explain gradient descent again", detail: "It was “Not yet” last week. Your old answer shows after you write.", buttonLabel: "Write it",
    });
  });
  test("2. the resource", () => {
    expect(next(make([{}], { projects: project }))).toMatchObject({ key: "resource", title: "Watch Resource number A", minutes: 20, buttonLabel: "Open" });
    expect(next(make([{ resource_url: "https://example.com/a" }]))).toMatchObject({ title: "Read Resource number A", minutes: 30 });
    expect(next(make([active({ tried_at: done })])).key).toBe("resource");
  });
  test("a link that is not a web address gets no button", () => {
    expect(next(make([{ resource_url: "javascript:alert(1)" }])).buttonLabel).toBeNull();
  });
  test("3. the thing to try", () => {
    expect(next(make([active({ resource_done_at: done })], { projects: project }))).toMatchObject({ key: "try", title: "Try it: do it by hand", buttonLabel: "I did it" });
  });
  test("4. explaining it", () => {
    const ready = active({ resource_done_at: done, tried_at: done, resource_title: "Gradient descent" });
    expect(next(make([ready], { projects: project }))).toMatchObject({
      key: "explain", title: "Explain gradient descent in your words", detail: "About 10 min. No looking back at the video.", minutes: 10, done: false,
    });
    expect(next(make([{ ...ready, answers: [["2027-02-11", null]] }])).key).toBe("explain");
  });
  test("5. the month's project, but not the first project or a finished one", () => {
    const list = [clear("2027-02-10"), {}];
    expect(next(make(list, { projects: project }))).toMatchObject({ key: "project", title: "Work on Sorter", href: "/ai/projects" });
    expect(next(make(list, { projects: [{ monthly: false }, { status: "finished" }] })).key).toBe("week-done");
  });
  test("6. done, with a look at the next concept", () => {
    expect(next(make([clear("2027-02-10"), {}]))).toMatchObject({ key: "week-done", title: "Done for this week", detail: "Next Monday: idea B.", done: true, buttonLabel: null });
    expect(next(make([review("2027-02-10", "2027-02-15")])).detail).toBe("Next Monday: explain idea A again.");
  });
  test("a finished path and an empty one", () => {
    expect(next(make([clear("2027-01-10"), clear("2027-01-20"), { status: "skipped" }]))).toMatchObject({ key: "path-done", title: "All 2 explained", done: true });
    expect(next(make([])).key).toBe("path-empty");
    expect(summarizeAi(make([])).progress).toBeNull();
  });
});

describe("heavy week", () => {
  const options = { heavy: true, projects: [{}] };
  test("asks only for the resource, 10 minutes at a time", () => {
    expect(next(make([{ resource_title: "Backpropagation" }], options))).toMatchObject({
      key: "heavy-resource", title: "Watch 10 minutes of Backpropagation", minutes: 10, detail: "Heavy class week, so this is all for today. The project is paused.",
    });
    expect(next(make([review("2027-02-03", "2027-02-08"), {}], options)).key).toBe("heavy-resource");
  });
  test("nothing more after the resource, and no project", () => {
    expect(next(make([active({ resource_done_at: done })], options))).toMatchObject({ key: "heavy-done", done: true });
    expect(next(make([clear("2027-02-10"), {}], options)).key).toBe("heavy-done");
    expect(next(make([review("2027-02-03", "2027-02-08")], options)).key).toBe("heavy-done");
    expect(next(make([clear("2027-02-10"), {}], { heavy: true })).key).toBe("week-done");
  });
});

describe("progress and finish date", () => {
  const four = [1, 2, 3, 4].map((n) => clear(`2027-01-0${n}`));
  test("Concept 5 of 13, filled by the ones that are clear", () => {
    const { progress } = summarizeAi(make([...four, active(), ...Array<C>(8).fill({})]));
    expect(progress).toEqual({ value: 4 / 13, text: "Concept 5 of 13" });
  });
  test("skipped ones are not counted", () => {
    const { concepts } = make([clear("2027-01-04"), { status: "skipped" }, {}]);
    const count = pathCount(concepts);
    expect([count.total, count.clear, count.numberOf("B"), count.numberOf("C")]).toEqual([2, 1, 0, 2]);
  });
  test("a finished week shows the count", () => {
    expect(summarizeAi(make([clear("2027-02-10"), {}])).progress).toEqual({ value: 0.5, text: "1 of 2 concepts explained" });
  });
  test("one a week from now, ending on a Sunday", () => {
    expect(expectedFinish(make([...four, active(), ...Array<C>(8).fill({})]))).toBe("2027-04-11");
    expect(expectedFinish(make([{}]))).toBe("2027-02-14");
  });
  test("moves a week when this week has no new one", () => {
    expect(expectedFinish(make([clear("2027-02-10"), {}]))).toBe("2027-02-21");
    expect(expectedFinish(make([review("2027-01-27", "2027-02-01"), review("2027-02-03", "2027-02-08"), {}]))).toBe("2027-02-21");
  });
  test("a last concept that comes back, and nothing left", () => {
    expect(expectedFinish(make([review("2027-02-10", "2027-02-15")]))).toBe("2027-02-21");
    expect(expectedFinish(make([review("2027-01-10", "2027-01-11")]))).toBe("2027-02-14");
    expect(expectedFinish(make([clear("2027-01-10"), { status: "skipped" }]))).toBeNull();
  });
});

describe("words and links", () => {
  const of = (resource_title: string, title: string) => topic({ resource_title, title });
  test("a short resource title names the idea, otherwise the concept's title does", () => {
    expect(of("Gradient descent", "How it improves")).toBe("Gradient descent");
    expect(of("But what is a neural network?", "What a neural network is")).toBe("What a neural network is");
    expect(of("ML Crash Course, overfitting module", "Memorizing versus learning")).toBe("Memorizing versus learning");
    expect(of("Retrieval guide", "Answering from your own notes")).toBe("Answering from your own notes");
    expect(of("", "Attention")).toBe("Attention");
  });
  test("mid-sentence keeps abbreviations", () => {
    expect(["How it improves", "AI apps", "A rule"].map(midSentence)).toEqual(["how it improves", "AI apps", "a rule"]);
  });
  test("only web links are safe", () => {
    expect(safeUrl(" https://example.com/a ")).toBe("https://example.com/a");
    expect(["javascript:alert(1)", "data:text/html,x", "ftp://a.b", "example.com", "", null].map(safeUrl)).toEqual([null, null, null, null, null, null]);
  });
  test("sources and videos", () => {
    expect(["https://www.3blue1brown.com/x", "https://platform.claude.com/x", "https://www.example.org/x", ""].map(sourceName)).toEqual(["3Blue1Brown", "Anthropic", "example.org", ""]);
    expect(["https://youtu.be/x", "https://notyoutube.com/x"].map(isVideo)).toEqual([true, false]);
  });
  test("weeks", () => {
    expect(["2027-02-08", "2027-02-07", "2027-01-31"].map((d) => weeksAgo(d, today))).toEqual(["this week", "last week", "two weeks ago"]);
    expect([weekRange(today), weekRange("2027-02-28"), weekRange("2027-03-01")]).toEqual(["Feb 8 to 14", "Feb 22 to 28", "Mar 1 to 7"]);
    expect(weekRange("2027-04-01")).toBe("Mar 29 to Apr 4");
  });
  test("a step without anything to do counts as done", () => {
    const [bare] = make([{ resource_title: "", resource_url: "", try_this: "" }]).concepts;
    expect([resourceDone(bare), tryDone(bare)]).toEqual([true, true]);
    expect(next(make([{ resource_title: "", resource_url: "", try_this: "" }]))).toMatchObject({ key: "explain", title: "Explain idea A in your words" });
  });
});
