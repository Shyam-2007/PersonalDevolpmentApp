import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { SetRow, Workout } from "@/lib/physique/workout/rules";
import { WorkoutStore, type SaveInput, type SaveWorkout } from "./store";
import { afterSave, combine, draftKey, mergeSets, nothingPending, placeSets, readDraft, type Pending } from "./sync";

const set = (id: string, number: number, more: Partial<SetRow> = {}): SetRow => ({
  id, exerciseId: "bench", position: 1, number, weight: 100, reps: 8, done: false, repsMin: 8, repsMax: 12, rest: 90, ...more });
const pending = (more: Partial<Pending>): Pending => ({ ...nothingPending, ...more });

describe("the sync merge", () => {
  test("unsaved changes win, new sets are added once, and removed ones stay away", () => {
    const merged = mergeSets([set("a", 1), set("b", 2), set("c", 3)], pending({
      sets: { a: set("a", 1, { reps: 10 }), d: set("d", 4) }, deleted: ["b"] }));
    expect(merged.map((s) => [s.id, s.reps])).toEqual([["a", 10], ["c", 8], ["d", 8]]);
  });
  test("a set the server already has is not shown twice, and keeps the server's place", () => {
    expect(mergeSets([set("a", 5)], pending({ sets: { a: set("a", 1, { done: true }) } }))).toEqual([set("a", 5, { done: true })]);
  });
  test("a change made while saving is kept for the next save", () => {
    const sent = pending({ sets: { a: set("a", 1), b: set("b", 2) }, notes: "x", deleted: ["c"] });
    const now = pending({ sets: { a: set("a", 1), b: set("b", 2, { reps: 9 }) }, notes: "xy", deleted: ["c", "d"] });
    expect(afterSave(now, sent)).toEqual(pending({ sets: { b: set("b", 2, { reps: 9 }) }, notes: "xy", deleted: ["d"] }));
  });
  test("two tabs", () => {
    expect(combine(pending({ sets: { a: set("a", 1, { reps: 1 }) }, deleted: ["c"] }),
      pending({ sets: { a: set("a", 1, { reps: 2 }), b: set("b", 2), c: set("c", 3) }, deleted: ["a"], notes: "hi" })))
      .toEqual(pending({ sets: { a: set("a", 1, { reps: 1 }), b: set("b", 2) }, deleted: ["c"], notes: "hi" }));
  });
  test("sets added on two devices each get their own place", () => {
    const saved = [set("a", 1), set("b", 2)];
    expect(placeSets([set("a", 9), set("c", 2), set("d", 3)], saved).map((s) => s.number)).toEqual([1, 3, 4]);
    const other = [set("x", 1, { exerciseId: "row" }), set("y", 2, { exerciseId: "row" })];
    expect(placeSets(other, saved).map((s) => [s.position, s.number])).toEqual([[2, 1], [2, 2]]);
  });
  test("a damaged draft, or one from another workout, is ignored", () => {
    expect(readDraft("{oops")).toBeNull();
    expect(readDraft(JSON.stringify({ startedAt: "1" }), "2")).toBeNull();
    expect(readDraft(JSON.stringify({ startedAt: "1" }), "1")?.pending).toEqual(nothingPending);
  });
});

describe("the running workout in the browser", () => {
  let storage: Map<string, string>, server: { sets: SetRow[]; notes: string; finished: boolean }, online: boolean, calls: SaveInput[], n = 0;
  const box = () => ({ getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) });
  const save: SaveWorkout = async (input) => {
    if (!online) throw new TypeError("Failed to fetch");
    calls.push(input);
    const rows = placeSets(input.sets, server.sets.filter((s) => !input.deleted.includes(s.id)));
    const ids = new Set(rows.map((r) => r.id));
    server = {
      sets: [...server.sets.filter((s) => !input.deleted.includes(s.id) && !ids.has(s.id)), ...rows],
      notes: input.notes ?? server.notes, finished: server.finished || input.finishedAgo !== null };
    return { ok: true, data: { status: "saved", ...server } };
  };
  let workout: Workout;
  const open = (send = save) => new WorkoutStore({ ...workout, sets: server.sets }, {}, send, box());

  beforeEach(() => {
    vi.useFakeTimers();
    storage = new Map(); online = true; calls = [];
    server = { sets: [set("a", 1), set("b", 2)], notes: "", finished: false };
    workout = { id: `w${n++}`, name: "W", date: "2027-02-12", templateId: null, startedAt: "t", finishedAt: null, notes: "", sets: [] };
  });
  afterEach(() => { vi.useRealTimers(); });

  test("a tick is saved and starts the exercise's own rest", async () => {
    const store = open();
    store.start();
    store.setDone("a", true);
    expect(store.get().rest?.endsAt).toBe(Date.now() + 90_000);
    expect(store.get().sync).toBe("saving");
    await vi.advanceTimersByTimeAsync(10);
    expect(store.get().sync).toBe("saved");
    expect(server.sets.find((s) => s.id === "a")?.done).toBe(true);
    store.setDone("a", false);
    expect(store.get().rest).toBeNull();
  });

  test("offline changes survive a refresh and arrive exactly once", async () => {
    online = false;
    const first = open();
    const close = first.start();
    first.setDone("a", true);
    first.addSet(1, "bench");
    first.removeSets(["b"]);
    await vi.advanceTimersByTimeAsync(3000);
    expect(first.get().sync).toBe("failed");
    close();

    const second = open();
    second.start();
    expect(second.get().sets).toEqual(first.get().sets);
    expect(second.get().rest?.setId).toBe("a");
    online = true;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(second.get().sync).toBe("saved");
    expect(server.sets).toHaveLength(2);
    expect(server.sets.map((s) => s.done)).toEqual([true, false]);
    expect(open().get().sets).toEqual(server.sets);
  });

  test("two open tabs do not lose each other's offline changes or keep saving forever", async () => {
    online = false;
    const one = open(), two = open();
    one.start(); two.start();
    one.setValues("a", { reps: 11 });
    two.setValues("b", { reps: 12 });
    await vi.advanceTimersByTimeAsync(2000);
    online = true;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.sets.map((s) => s.reps)).toEqual([11, 12]);
    expect(calls.length).toBeLessThan(6);
    expect([one.get().sync, two.get().sync]).toEqual(["saved", "saved"]);
  });

  test("a save whose answer was lost can be sent again without a copy", async () => {
    let lose = true;
    const store = open(async (input) => {
      const answer = await save(input);
      if (lose) { lose = false; throw new TypeError("Failed to fetch"); }
      return answer;
    });
    store.start();
    store.addSet(1, "bench");
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(2);
    expect(server.sets).toHaveLength(3);
    expect(store.get().sync).toBe("saved");
  });

  test("undo puts a removed set back", async () => {
    const store = open();
    store.start();
    const undo = store.removeSets(["b"]);
    await vi.advanceTimersByTimeAsync(10);
    expect(server.sets).toHaveLength(1);
    undo();
    await vi.advanceTimersByTimeAsync(10);
    expect(server.sets.map((s) => s.id).sort()).toEqual(["a", "b"]);
  });

  test("finishing offline waits, can be taken back, and ends once saved", async () => {
    online = false;
    const store = open();
    store.start();
    store.finish();
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.get()).toMatchObject({ finishing: true, ended: null });
    store.keepGoing();
    expect(store.get().finishing).toBe(false);
    store.finish();
    await vi.advanceTimersByTimeAsync(1000);
    online = true;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(store.get().ended).toBe("finished");
    expect(calls.at(-1)?.finishedAgo).toBeGreaterThan(0);
    expect(storage.has(draftKey(workout.id))).toBe(false);
  });

  test("clearing the reps takes the tick away", () => {
    const store = open();
    store.setDone("a", true);
    store.setValues("a", { reps: null });
    expect(store.get().sets[0]).toMatchObject({ reps: null, done: false });
  });

  test("says so when the browser cannot keep changes", () => {
    const store = new WorkoutStore(workout, {}, save, { ...box(), setItem: () => { throw new Error("Full"); } });
    store.setNotes("hello");
    expect(store.get().kept).toBe(false);
  });
});
