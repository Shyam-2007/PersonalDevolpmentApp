"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PhysiqueHeader } from "@/components/shell/page-header";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState, PastelCard, type Pastel } from "@/components/ui/card";
import { TextArea } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Column, Columns, Page } from "@/components/ui/page";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { discardWorkout, previousFor, saveWorkout } from "./actions";
import type { ActiveData } from "@/lib/physique/workout/data";
import { ExercisePicker, muscleLine, usePreloadedExercises } from "./picker";
import {
  capital, countSets, equipmentName, formatNumber, formatSet, groupSets, needsWeight, parseNumber, type Exercise, type Previous, type SetRow,
} from "@/lib/physique/workout/rules";
import { WorkoutStore } from "./store";
import { MuscleBar } from "./weekly-sets";

const everyQuarter = (tick: () => void) => {
  const timer = setInterval(tick, 250);
  // A sleeping phone stops timers, so look again the moment it wakes.
  document.addEventListener("visibilitychange", tick);
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
};
/** The browser's clock, in steps of a quarter second. Null while the page is being put together on the server. */
const useClock = () => useSyncExternalStore<number | null>(everyQuarter, () => Math.floor(Date.now() / 250) * 250, () => null);

function browserStorage() {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}
const colors: Pastel[] = ["peach", "lilac"];

export function ActiveWorkout(data: ActiveData) {
  const [store] = useState(() => new WorkoutStore(data.workout, data.exercises, saveWorkout, browserStorage()));
  const state = useSyncExternalStore(store.subscribe, store.get, store.getInitial);
  const [opened] = useState(() => Date.now() - data.elapsedMs);
  const [added, setAdded] = useState<Record<string, Previous>>({});
  const [sheet, setSheet] = useState<"add" | "finish" | "discard" | null>(null);
  const [options, setOptions] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ setId: string; field: "weight" | "reps" } | null>(null);
  const notify = useNotice();
  const router = useRouter();
  const discarding = useSave();
  usePreloadedExercises();

  useEffect(() => {
    const stop = store.start();
    const hurry = () => store.flush();
    window.addEventListener("online", hurry);
    window.addEventListener("pagehide", hurry);
    document.addEventListener("visibilitychange", hurry);
    return () => {
      stop();
      window.removeEventListener("online", hurry);
      window.removeEventListener("pagehide", hurry);
      document.removeEventListener("visibilitychange", hurry);
    };
  }, [store]);

  const { ended } = state;
  const told = useRef(false);
  useEffect(() => {
    if (!ended || told.current) return;
    told.current = true;
    notify({ text: ended === "finished" ? "Workout saved" : "This workout was discarded" });
    router.refresh();
  }, [ended, notify, router]);

  const groups = groupSets(state.sets);
  const previous = { ...added, ...data.previous };
  const done = state.sets.filter((s) => s.done).length;
  const open = state.sets.length - done;
  const chosen = groups.find((g) => g.key === options);
  const info = (id: string): Exercise => state.exercises[id] ?? { id, name: "Exercise", primary: [], secondary: [], equipment: "other" };

  // The weekly bar follows the exercise being worked on.
  const current = groups.find((g) => g.sets.some((s) => !s.done)) ?? groups.at(-1);
  const muscle = current && info(current.exerciseId).primary[0];
  const week = countSets([...data.weekSets, ...state.sets], { ...data.weekExercises, ...state.exercises });

  function tick(set: SetRow) {
    if (set.done) { store.setDone(set.id, false); return; }
    const field = needsWeight(info(set.exerciseId).equipment) && set.weight === null ? "weight" : !set.reps ? "reps" : null;
    setProblem(field && { setId: set.id, field });
    if (field) document.getElementById(`${field}-${set.id}`)?.focus();
    else store.setDone(set.id, true);
  }
  function remove(ids: string[], text: string) {
    const undo = store.removeSets(ids);
    setOptions(null);
    notify({ text, undo });
  }
  async function pick(exercise: Exercise) {
    setSheet(null);
    // Without a connection the exercise is added straight away, with no previous numbers.
    const result = navigator.onLine
      ? await Promise.race([previousFor(exercise.id).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 3000))]) : null;
    const last = result?.ok ? result.data : null;
    if (last) setAdded((a) => ({ ...a, [exercise.id]: last }));
    store.addExercise(exercise, last);
  }

  return (
    <Page>
      <PhysiqueHeader title={data.workout.name}
        // The shared title button pulls the next line up when a long name wraps, so give it room back.
        subtitle={<span className={data.workout.name.length > 18 ? "block pt-1.5" : undefined}><Elapsed since={opened} start={data.elapsedMs} />{" "}<span role="status">{state.sync === "saved" ? "Saved" : state.sync === "saving" ? "Saving" : "Not saved yet"}</span></span>}
        actions={<Button className="!bg-mint !px-3.5 !text-on-pastel" onClick={() => setSheet("finish")}>Finish</Button>} />

      {state.sync === "failed" && (
        <div role="alert" className="flex items-center gap-3 rounded-field border-2 border-peach px-3 py-2.5">
          <Icon name="warning" className="text-peach" />
          <p className="min-w-0 flex-1">
            {state.finishing ? "Your workout finishes as soon as it can be saved. " : ""}
            {state.problem ?? (state.kept ? "No connection. Your sets are kept on this phone and save when it is back."
              : "No connection, and this browser cannot keep your sets. Leave this page open until it is back.")}
          </p>
          <Button className="shrink-0" onClick={store.flush}>Try now</Button>
        </div>
      )}
      {state.finishing && state.sync === "failed" && <Button onClick={() => store.keepGoing()}>Keep working out instead</Button>}
      {state.rest && <RestTimer endsAt={state.rest.endsAt} onSkip={() => store.skipRest()} />}

      {!groups.length && (
        <EmptyState title="No exercises yet" text="Add the first one to start logging sets.">
          <Button variant="primary" onClick={() => setSheet("add")}>Add exercise</Button>
        </EmptyState>
      )}
      <Columns>
        {groups.map((g, i) => (
          <ExerciseCard key={g.key} exercise={info(g.exerciseId)} sets={g.sets} color={colors[i % colors.length]} previous={previous[g.exerciseId]}
            problem={problem} onTick={tick} onOptions={() => setOptions(g.key)} onAdd={() => store.addSet(g.position, g.exerciseId)}
            onChange={(id, values) => { setProblem(null); store.setValues(id, values); }} />
        ))}
        <Column>
          {muscle && <Card className="!px-3.5 !py-4"><MuscleBar name={`${capital(muscle)} this week`} sets={week[muscle] ?? 0} /></Card>}
          <Card>
            <TextArea label="Notes" rows={2} maxLength={5000} value={state.notes} onChange={(e) => store.setNotes(e.target.value)} />
          </Card>
          {groups.length > 0 && <Button variant="primary" onClick={() => setSheet("add")}><Icon name="plus" size={18} />Add exercise</Button>}
          <Button className="!bg-transparent !text-muted" onClick={() => setSheet("discard")}>Discard workout</Button>
        </Column>
      </Columns>

      <ExercisePicker open={sheet === "add"} onClose={() => setSheet(null)} onPick={pick} taken={groups.map((g) => g.exerciseId)} />

      <Sheet open={sheet === "finish"} onClose={() => setSheet(null)} title={done ? "Finish workout?" : "No sets ticked yet"} guard={false}>
        <p className="text-muted">
          {done === 0 ? "Tick at least one set to save this workout, or discard it."
            : `${done} ${done === 1 ? "set" : "sets"} done.${open ? ` ${open} ${open === 1 ? "is" : "are"} not ticked and will not count.` : ""}`}
        </p>
        {done > 0 ? <Button variant="primary" onClick={() => { setSheet(null); store.finish(); }}>Finish and save</Button>
          : <Button onClick={() => setSheet("discard")}>Discard workout</Button>}
        <Button onClick={() => setSheet(null)}>Keep going</Button>
      </Sheet>

      <Sheet open={sheet === "discard"} onClose={() => setSheet(null)} title="Discard this workout?" guard={false}>
        <p className="text-muted">{done ? `The ${done} ${done === 1 ? "set" : "sets"} you ticked will be deleted.` : "No sets are ticked yet."} This cannot be undone.</p>
        <FormError>{discarding.error}</FormError>
        <Button variant="primary" onClick={() => setSheet(null)}>Keep going</Button>
        <Button disabled={discarding.saving} onClick={() => discarding.save(() => discardWorkout(data.workout.id), () => { setSheet(null); store.discarded(); })}>
          {discarding.saving ? "Discarding" : "Discard"}
        </Button>
      </Sheet>

      <Sheet open={Boolean(chosen)} onClose={() => setOptions(null)} title={chosen ? info(chosen.exerciseId).name : ""} guard={false}>
        {chosen && (
          <>
            <p className="text-muted">{muscleLine(info(chosen.exerciseId))}</p>
            <ul className="flex flex-col">
              {chosen.sets.map((s, i) => (
                <li key={s.id} className="flex min-h-12 items-center justify-between border-t border-line">
                  <span>Set {i + 1}<span className="text-muted">{s.reps !== null ? `, ${formatSet(s)}` : ""}{s.done ? ", done" : ""}</span></span>
                  <IconButton label={`Remove set ${i + 1}`} className="text-muted" onClick={() => remove([s.id], "Set removed")}><Icon name="trash" /></IconButton>
                </li>
              ))}
            </ul>
            <Button onClick={() => remove(chosen.sets.map((s) => s.id), "Exercise removed")}>Remove exercise</Button>
          </>
        )}
      </Sheet>
    </Page>
  );
}

function Elapsed({ since, start }: { since: number; start: number }) {
  const now = useClock();
  const minutes = Math.max(0, Math.floor((now === null ? start : Math.max(start, now - since)) / 60_000));
  return <>{minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`}<span aria-hidden="true"> · </span></>;
}

const SHOW_AFTER = 5 * 60;
function RestTimer({ endsAt, onSkip }: { endsAt: number; onSkip: () => void }) {
  const now = useClock();
  if (now === null) return null;
  const left = Math.round((endsAt - now) / 1000);
  if (left < -SHOW_AFTER) return null;
  const over = left <= 0;
  return (
    <PastelCard color="blue" aria-label="Rest timer" className="sticky top-2 z-10 !flex-row items-center justify-between !p-[18px]">
      <div>
        <p className="font-medium text-on-pastel-muted" role="status">{over ? "Rest is over" : "Rest"}</p>
        <p role="timer" className="text-[44px] leading-[1.1] font-semibold tabular-nums">
          {over ? "Go" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
        </p>
      </div>
      <Button variant="onPastel" className="!px-3.5" onClick={onSkip}>{over ? "Close" : "Skip"}</Button>
    </PastelCard>
  );
}

const grid = "grid grid-cols-[34px_minmax(0,1fr)_66px_58px_44px] items-center gap-x-2";
function ExerciseCard({ exercise, sets, color, previous, problem, onTick, onOptions, onAdd, onChange }: {
  exercise: Exercise; sets: SetRow[]; color: Pastel; previous?: Previous; problem: { setId: string; field: "weight" | "reps" } | null;
  onTick: (set: SetRow) => void; onOptions: () => void; onAdd: () => void;
  onChange: (id: string, values: { weight?: number | null; reps?: number | null }) => void;
}) {
  const [first] = sets;
  const aim = first.repsMin && first.repsMax ? `, aim for ${first.repsMin === first.repsMax ? first.repsMin : `${first.repsMin} to ${first.repsMax}`}` : "";
  const wrong = problem && sets.find((s) => s.id === problem.setId) ? problem : null;
  return (
    <section aria-label={exercise.name} className="min-w-0 overflow-hidden rounded-card bg-card">
      <div className="flex items-center justify-between gap-2 py-3 pr-2.5 pl-4 text-on-pastel" style={{ background: `var(--color-${color})` }}>
        <div className="min-w-0">
          <h2 className="text-head font-semibold break-words">{exercise.name}</h2>
          <p className="text-small text-on-pastel-muted">{equipmentName(exercise.equipment)}{aim}</p>
        </div>
        <IconButton label={`Options for ${exercise.name}`} className="text-on-pastel" onClick={onOptions}><Icon name="dots" strokeWidth={3.5} /></IconButton>
      </div>
      <div className="flex flex-col gap-2 px-4 pt-3 pb-3.5">
        {previous?.hint && <p className="flex items-start gap-2 pb-1 text-small text-yellow"><Icon name="bulb" size={18} />{previous.hint}</p>}
        <div className={`${grid} text-center text-small text-muted`} aria-hidden="true"><span>Set</span><span>Previous</span><span>lbs</span><span>Reps</span><span /></div>
        {sets.map((s, i) => {
          const last = previous?.sets[i];
          const name = `set ${i + 1} of ${exercise.name}`;
          return (
            <div key={s.id} role="group" aria-label={capital(name)} className={`${grid} text-center`}>
              <span className="font-semibold">{i + 1}</span>
              <span className="text-muted">{last ? formatSet(last) : <><span aria-hidden="true">–</span><span className="sr-only">No previous result</span></>}</span>
              <NumberCell id={`weight-${s.id}`} label={`Weight in lbs, ${name}`} value={s.weight} decimals max={9999}
                wrong={wrong?.setId === s.id && wrong.field === "weight"} onChange={(weight) => onChange(s.id, { weight })} />
              <NumberCell id={`reps-${s.id}`} label={`Reps, ${name}`} value={s.reps} max={999}
                wrong={wrong?.setId === s.id && wrong.field === "reps"} onChange={(reps) => onChange(s.id, { reps })} />
              <button type="button" aria-pressed={s.done} aria-label={`Done, ${name}`} onClick={() => onTick(s)}
                className={`flex size-11 items-center justify-center rounded-button ${s.done ? "bg-mint text-on-pastel" : "bg-input text-muted"}`}>
                <Icon name="check" />
              </button>
            </div>
          );
        })}
        {wrong && <p role="alert" className="text-small text-peach">{wrong.field === "weight" ? "Add the weight first, or 0 for none." : "Add your reps first."}</p>}
        <Button className="mt-1 !bg-transparent !text-muted" aria-label={`Add set to ${exercise.name}`} onClick={onAdd}><Icon name="plus" size={18} />Add set</Button>
      </div>
    </section>
  );
}

const asText = (n: number | null) => (n === null ? "" : String(n));
/** Keeps what is typed as text, so "12." on the way to "12.5" is not lost. */
function NumberCell({ id, label, value, decimals = false, max, wrong, onChange }: {
  id: string; label: string; value: number | null; decimals?: boolean; max: number; wrong: boolean; onChange: (value: number | null) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input id={id} aria-label={label} aria-invalid={wrong || undefined} type="text" inputMode={decimals ? "decimal" : "numeric"} autoComplete="off"
      placeholder="–" value={typed ?? (value === null ? "" : formatNumber(value).replaceAll(",", ""))}
      onFocus={(e) => { setTyped(asText(value)); e.target.select(); }}
      onBlur={() => setTyped(null)}
      onChange={(e) => {
        const next = parseNumber(e.target.value, { decimals, max });
        // Letters and numbers that are too large are simply not accepted.
        if (next === undefined) return;
        setTyped(e.target.value);
        if (next !== value) onChange(next);
      }}
      className="h-11 w-full scroll-mt-32 rounded-field border-2 border-transparent bg-input px-0.5 text-center text-body font-semibold placeholder:text-muted aria-invalid:border-peach" />
  );
}
