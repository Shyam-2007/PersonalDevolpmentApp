import type { ActionResult } from "@/lib/db/result";
import { DEFAULT_REST, type Exercise, type Previous, type SetRow, type Workout } from "@/lib/physique/workout/rules";
import { afterSave, combine, draftKey, isPending, mergeSets, nothingPending, readDraft, type Draft, type Pending } from "./sync";

export type SaveInput = {
  workoutId: string; startedAt: string; sets: SetRow[]; deleted: string[]; notes: string | null;
  /** Milliseconds since Finish was tapped, so the phone's clock does not have to be right. Null when not finishing. */
  finishedAgo: number | null;
};
/** "gone" means the workout was discarded, here or on another device. */
export type SaveResult = { status: "saved"; sets: SetRow[]; notes: string; finished: boolean } | { status: "gone" };
export type SaveWorkout = (input: SaveInput) => Promise<ActionResult<SaveResult>>;
type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export type State = {
  sets: SetRow[]; notes: string; exercises: Record<string, Exercise>;
  rest: Draft["rest"];
  sync: "saved" | "saving" | "failed";
  /** The server's own message, when it answered but could not save. */
  problem: string | null;
  finishing: boolean;
  ended: "finished" | "gone" | null;
  /** False when the browser refuses to keep the unsaved changes, such as when its storage is full. */
  kept: boolean;
};

const RETRY = [2_000, 5_000, 10_000, 20_000];
const TYPING_PAUSE = 700;
const SAVE_TIMEOUT = 20_000;
// One save at a time per workout, even when the page is left and opened again in between.
const lines = new Map<string, Promise<unknown>>();

export function toInput(workoutId: string, startedAt: string, p: Pending, now: number): SaveInput {
  return {
    workoutId, startedAt, sets: Object.values(p.sets), deleted: p.deleted, notes: p.notes,
    finishedAgo: p.finishTapped === null ? null : Math.max(0, now - p.finishTapped),
  };
}

/**
 * The running workout in the browser. Every change is written to the browser's storage first and sent second,
 * so a refresh or a lost connection loses nothing. The server confirms, and only then is a change forgotten here.
 */
export class WorkoutStore {
  private tab = Math.random().toString(36).slice(2);
  private saved: SetRow[];
  private savedNotes: string;
  private exercises: Record<string, Exercise>;
  private draft: Draft;
  private state: State;
  readonly initial: State;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private sending = false;
  private failures = 0;
  private live = false;

  constructor(readonly workout: Workout, exercises: Record<string, Exercise>, private send: SaveWorkout, private storage: Storage | null) {
    this.saved = workout.sets;
    this.savedNotes = workout.notes;
    this.exercises = exercises;
    this.initial = {
      sets: workout.sets, notes: workout.notes, exercises, rest: null, sync: "saved", problem: null, finishing: false, ended: null, kept: true,
    };
    this.draft = this.read() ?? { startedAt: workout.startedAt, tab: this.tab, pending: nothingPending, rest: null, added: {} };
    this.state = this.initial;
    this.update({ sync: isPending(this.draft.pending) ? "saving" : "saved" });
  }

  get = () => this.state;
  getInitial = () => this.initial;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  /** Call when the page opens. Returns the function to call when it closes. */
  start = () => {
    this.live = true;
    // Changes left by the last visit now belong to this page.
    if (isPending(this.draft.pending) || this.draft.rest) this.persist();
    if (isPending(this.draft.pending)) this.flush();
    return () => {
      this.flush();
      this.live = false;
      clearTimeout(this.timer);
    };
  };

  private read(): Draft | null {
    try { return readDraft(this.storage?.getItem(draftKey(this.workout.id)) ?? null, this.workout.startedAt); } catch { return null; }
  }
  private write(confirmed: Pending = nothingPending): boolean {
    // Another tab may have left unsaved changes here. Take them along instead of writing over them,
    // except for what was just confirmed. Without that, two tabs would pass the same change back and forth.
    const other = this.read();
    if (other && other.tab !== this.tab) {
      const theirs = afterSave(other.pending, confirmed);
      if (isPending(theirs)) this.draft = { ...this.draft, pending: combine(this.draft.pending, theirs), added: { ...other.added, ...this.draft.added } };
    }
    return this.persist();
  }
  private persist(): boolean {
    this.draft = { ...this.draft, tab: this.tab };
    try {
      this.storage?.setItem(draftKey(this.workout.id), JSON.stringify(this.draft));
      return this.storage !== null;
    } catch { return false; }
  }
  private forget() {
    try { this.storage?.removeItem(draftKey(this.workout.id)); } catch { /* Nothing kept, nothing to remove. */ }
  }

  private update(change: Partial<State> = {}) {
    const { pending, rest, added } = this.draft;
    this.state = {
      ...this.state, sets: mergeSets(this.saved, pending), notes: pending.notes ?? this.savedNotes,
      exercises: { ...added, ...this.exercises }, rest, finishing: pending.finishTapped !== null, ...change,
    };
    this.listeners.forEach((l) => l());
  }

  private change(pending: Partial<Pending>, delay = 0, more: Partial<Draft> = {}) {
    if (this.state.ended) return;
    this.draft = { ...this.draft, ...more, pending: { ...this.draft.pending, ...pending } };
    const kept = this.write();
    this.update({ kept, sync: this.state.sync === "failed" ? "failed" : "saving" });
    this.plan(delay);
  }
  private plan(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(this.flush, delay);
  }

  /** Sends whatever is not saved yet. Safe to call at any time. */
  flush = () => {
    clearTimeout(this.timer);
    if (this.sending || this.state.ended || !isPending(this.draft.pending)) return;
    this.sending = true;
    void this.run();
  };

  private async run() {
    const { id, startedAt } = this.workout;
    await lines.get(id);
    if (this.state.ended) { this.sending = false; return; }
    const sent = this.draft.pending;
    if (this.state.sync !== "failed") this.update({ sync: "saving" });
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const work = Promise.race([
      this.send(toInput(id, startedAt, sent, Date.now())),
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("Too slow")), SAVE_TIMEOUT); }),
    ]).then((r) => r ?? null, () => null);
    lines.set(id, work);
    const result = await work;
    clearTimeout(timeout);
    this.sending = false;

    if (!result?.ok) {
      const wait = RETRY[Math.min(this.failures++, RETRY.length - 1)];
      this.update({ sync: "failed", problem: result ? result.error : null });
      if (this.live) this.plan(wait);
      return;
    }
    this.failures = 0;
    if (result.data.status === "gone") {
      this.forget();
      this.update({ ended: "gone" });
      return;
    }
    this.saved = result.data.sets;
    this.savedNotes = result.data.notes;
    this.draft = { ...this.draft, pending: afterSave(this.draft.pending, sent) };
    const more = isPending(this.draft.pending);
    if (result.data.finished && !more) {
      this.forget();
      this.update({ sync: "saved", problem: null, ended: "finished" });
      return;
    }
    const kept = this.write(sent);
    this.update({ sync: isPending(this.draft.pending) ? "saving" : "saved", problem: null, kept });
    if (isPending(this.draft.pending)) this.plan(0);
  }

  setValues(id: string, values: Partial<Pick<SetRow, "weight" | "reps">>) {
    const set = this.state.sets.find((s) => s.id === id);
    if (!set) return;
    const next = { ...set, ...values };
    // A ticked set always has reps, so clearing them takes the tick away.
    if (next.reps === null) next.done = false;
    this.change({ sets: { ...this.draft.pending.sets, [id]: next } }, TYPING_PAUSE);
  }

  setDone(id: string, done: boolean) {
    const set = this.state.sets.find((s) => s.id === id);
    if (!set) return;
    const seconds = set.rest ?? DEFAULT_REST;
    const rest = done ? (seconds > 0 ? { endsAt: Date.now() + seconds * 1000, setId: id } : null)
      : this.draft.rest?.setId === id ? null : this.draft.rest;
    this.change({ sets: { ...this.draft.pending.sets, [id]: { ...set, done } } }, 0, { rest });
  }

  skipRest() {
    this.draft = { ...this.draft, rest: null };
    this.update({ kept: this.write() });
  }

  setNotes(notes: string) { this.change({ notes }, TYPING_PAUSE); }

  private add(sets: SetRow[], added: Record<string, Exercise> = {}) {
    const ids = new Set(sets.map((s) => s.id));
    this.change({
      sets: { ...this.draft.pending.sets, ...Object.fromEntries(sets.map((s) => [s.id, s])) },
      deleted: this.draft.pending.deleted.filter((id) => !ids.has(id)),
    }, 0, { added: { ...this.draft.added, ...added } });
  }

  /** Adds a set to an exercise, starting from the numbers of the set before it. */
  addSet(position: number, exerciseId: string) {
    const block = this.state.sets.filter((s) => s.position === position && s.exerciseId === exerciseId).sort((a, b) => a.number - b.number);
    const last = block.at(-1);
    if (last) this.add([{ ...last, id: crypto.randomUUID(), number: last.number + 1, done: false }]);
  }

  addExercise(exercise: Exercise, previous: Previous | null) {
    const position = Math.max(0, ...this.state.sets.map((s) => s.position)) + 1;
    this.add([0, 1, 2].map((i) => ({
      id: crypto.randomUUID(), exerciseId: exercise.id, position, number: i + 1, done: false,
      weight: previous?.sets[i]?.weight ?? null, reps: previous?.sets[i]?.reps ?? null, repsMin: 8, repsMax: 12, rest: DEFAULT_REST,
    })), { [exercise.id]: exercise });
  }

  /** Returns a function that puts the sets back. */
  removeSets(ids: string[]): () => void {
    const removed = this.state.sets.filter((s) => ids.includes(s.id));
    const sets = { ...this.draft.pending.sets };
    for (const id of ids) delete sets[id];
    const rest = this.draft.rest && ids.includes(this.draft.rest.setId) ? null : this.draft.rest;
    this.change({ sets, deleted: [...new Set([...this.draft.pending.deleted, ...ids])] }, 0, { rest });
    return () => this.add(removed);
  }

  finish() { this.change({ finishTapped: Date.now() }, 0, { rest: null }); }
  keepGoing() { this.change({ finishTapped: null }); }

  /** Call after the workout was discarded on the server. */
  discarded() {
    this.draft = { ...this.draft, pending: nothingPending, rest: null };
    clearTimeout(this.timer);
    this.forget();
    this.update({ ended: "gone" });
  }
}
