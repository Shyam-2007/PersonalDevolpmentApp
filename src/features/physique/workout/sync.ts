import type { Exercise, SetRow } from "@/lib/physique/workout/rules";

// How unsaved changes on the phone and the saved workout come together. Pure, so it can be tested.

/** Everything changed on this device that the server has not confirmed yet. */
export type Pending = {
  /** Whole sets, by id. Sending the same one twice changes nothing. */
  sets: Record<string, SetRow>;
  deleted: string[];
  notes: string | null;
  /** Browser time when Finish was tapped. */
  finishTapped: number | null;
};
export const nothingPending: Pending = { sets: {}, deleted: [], notes: null, finishTapped: null };
export const isPending = (p: Pending) =>
  Object.keys(p.sets).length > 0 || p.deleted.length > 0 || p.notes !== null || p.finishTapped !== null;

/** The saved sets with this device's unsaved changes on top. */
export function mergeSets(saved: SetRow[], pending: Pending): SetRow[] {
  const gone = new Set(pending.deleted);
  const result = saved.filter((s) => !gone.has(s.id)).map((s) => {
    const mine = pending.sets[s.id];
    // The saved place wins, because the server may have moved a set to a free place.
    return mine ? { ...mine, position: s.position, number: s.number } : s;
  });
  const known = new Set(saved.map((s) => s.id));
  return [...result, ...Object.values(pending.sets).filter((s) => !known.has(s.id) && !gone.has(s.id))];
}

const isSame = (a: SetRow | undefined, b: SetRow | undefined) => JSON.stringify(a) === JSON.stringify(b);
/** What is still unsaved after `sent` was confirmed. Anything changed while it was on its way stays. */
export function afterSave(now: Pending, sent: Pending): Pending {
  return {
    sets: Object.fromEntries(Object.entries(now.sets).filter(([id, s]) => !isSame(s, sent.sets[id]))),
    deleted: now.deleted.filter((id) => !sent.deleted.includes(id)),
    notes: now.notes === sent.notes ? null : now.notes,
    finishTapped: now.finishTapped === sent.finishTapped ? null : now.finishTapped,
  };
}

/** Two tabs' unsaved changes together. `mine` wins where both changed the same thing. */
export function combine(mine: Pending, other: Pending): Pending {
  const deleted = [...new Set([...other.deleted.filter((id) => !mine.sets[id]), ...mine.deleted])];
  const sets = { ...other.sets, ...mine.sets };
  for (const id of deleted) delete sets[id];
  return { sets, deleted, notes: mine.notes ?? other.notes, finishTapped: mine.finishTapped ?? other.finishTapped };
}

/**
 * Gives each incoming set a place nobody else has. A set that is already saved keeps its place.
 * Needed when two devices each added a set or an exercise while apart.
 */
export function placeSets(incoming: SetRow[], saved: SetRow[]): SetRow[] {
  const all = new Map(saved.map((s) => [s.id, s]));
  return incoming.map((set) => {
    const old = all.get(set.id);
    let { position, number } = old ?? set;
    if (!old) {
      const rows = [...all.values()];
      const owner = rows.find((r) => r.position === position);
      if (owner && owner.exerciseId !== set.exerciseId) {
        position = rows.find((r) => r.exerciseId === set.exerciseId)?.position ?? Math.max(...rows.map((r) => r.position)) + 1;
      }
      const taken = rows.filter((r) => r.position === position).map((r) => r.number);
      if (taken.includes(number)) number = Math.max(...taken) + 1;
    }
    const placed = { ...set, position, number };
    all.set(set.id, placed);
    return placed;
  });
}

/** What is kept in the browser for one workout. */
export type Draft = {
  startedAt: string; tab: string; pending: Pending;
  /** The rest timer is an end time, so it stays right after a refresh or while the phone sleeps. */
  rest: { endsAt: number; setId: string } | null;
  /** Details of exercises added on this device, so they can be shown before they are saved. */
  added: Record<string, Exercise>;
};
export const draftPrefix = "workout:";
export const draftKey = (workoutId: string) => `${draftPrefix}${workoutId}`;

/** Reads a draft, or null when there is none, it is damaged, or it belongs to an earlier workout with the same id. */
export function readDraft(text: string | null, startedAt?: string): Draft | null {
  if (!text) return null;
  try {
    const d = JSON.parse(text) as Partial<Draft>;
    if (typeof d.startedAt !== "string" || (startedAt !== undefined && d.startedAt !== startedAt)) return null;
    return {
      startedAt: d.startedAt, tab: d.tab ?? "", rest: d.rest ?? null, added: d.added ?? {},
      pending: { ...nothingPending, ...d.pending },
    };
  } catch {
    return null;
  }
}
