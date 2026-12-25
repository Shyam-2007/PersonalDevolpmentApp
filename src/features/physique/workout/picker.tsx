"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { SelectInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Sheet } from "@/components/ui/sheet";
import { capital, equipmentName, searchExercises, type Exercise } from "@/lib/physique/workout/rules";

let loaded: Exercise[] | null = null;
let loading: Promise<Exercise[]> | null = null;
/** The whole list is fetched once and kept, so search also works after the connection drops. */
function fetchExercises(): Promise<Exercise[]> {
  loading ??= fetch("/physique/workout/exercises").then(async (r) => {
    if (!r.ok || !r.headers.get("content-type")?.includes("json")) throw new Error("No list");
    loaded = (await r.json()) as Exercise[];
    return loaded;
  }).catch((error) => { loading = null; throw error; });
  return loading;
}

/** Gets the list ready before it is needed. */
export function usePreloadedExercises() {
  useEffect(() => { fetchExercises().catch(() => {}); }, []);
}

export const muscleLine = (e: Exercise) =>
  [e.primary.map(capital).join(", "), e.secondary.length ? `also ${e.secondary.join(", ")}` : ""].filter(Boolean).join(", ") || "No muscles listed";

export function ExercisePicker({ open, onClose, onPick, taken }: {
  open: boolean; onClose: () => void; onPick: (exercise: Exercise) => void; taken: string[];
}) {
  return <Sheet open={open} onClose={onClose} title="Add exercise" guard={false}><Search onPick={onPick} taken={taken} /></Sheet>;
}

const PAGE = 30;
function Search({ onPick, taken }: { onPick: (exercise: Exercise) => void; taken: string[] }) {
  const [all, setAll] = useState(loaded);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [muscle, setMuscle] = useState("");
  const [equipment, setEquipment] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (loaded) return;
    let here = true;
    fetchExercises().then((list) => { if (here) { setAll(list); setFailed(false); } }, () => { if (here) setFailed(true); });
    return () => { here = false; };
  }, [attempt]);

  const muscles = useMemo(() => [...new Set((all ?? []).flatMap((e) => e.primary))].sort(), [all]);
  const kinds = useMemo(() => [...new Set((all ?? []).map((e) => e.equipment))].sort((a, b) => equipmentName(a).localeCompare(equipmentName(b))), [all]);
  const results = useMemo(() => searchExercises(all ?? [], { text, muscle, equipment }), [all, text, muscle, equipment]);
  const reset = () => setShown(PAGE);

  return (
    <div className="flex min-h-[70dvh] flex-col gap-3 lg:min-h-[480px]">
      <div className="flex">
        <TextInput label="Name" type="search" placeholder="Such as bench press" autoComplete="off" value={text}
          onChange={(e) => { setText(e.target.value); reset(); }} />
      </div>
      <div className="flex gap-2">
        <SelectInput label="Muscle" value={muscle} onChange={(e) => { setMuscle(e.target.value); reset(); }}>
          <option value="">Any muscle</option>
          {muscles.map((m) => <option key={m} value={m}>{capital(m)}</option>)}
        </SelectInput>
        <SelectInput label="Equipment" value={equipment} onChange={(e) => { setEquipment(e.target.value); reset(); }}>
          <option value="">Any equipment</option>
          {kinds.map((k) => <option key={k} value={k}>{equipmentName(k)}</option>)}
        </SelectInput>
      </div>
      {!all && !failed && (
        <>
          <p role="status" className="sr-only">Loading exercises</p>
          {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 !rounded-field !bg-input" />)}
        </>
      )}
      {!all && failed && (
        <>
          <FormError>The exercise list did not load. Check your connection.</FormError>
          <Button onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Try again</Button>
        </>
      )}
      {all && (
        <>
          <p role="status" className="text-small text-muted">
            {results.length === 0 ? "No exercise matches. Try fewer words or another filter." : `${results.length} ${results.length === 1 ? "exercise" : "exercises"}`}
          </p>
          <ul className="flex flex-col">
            {results.slice(0, shown).map((e) => {
              const added = taken.includes(e.id);
              return (
                <li key={e.id} className="border-t border-line first:border-t-0">
                  <button type="button" disabled={added} onClick={() => onPick(e)} className="flex min-h-14 w-full flex-col justify-center gap-0.5 py-2 text-left">
                    <span className={`font-semibold ${added ? "text-muted" : ""}`}>{e.name}{added && ", already added"}</span>
                    <span className="text-small text-muted">{equipmentName(e.equipment)}. {muscleLine(e)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {results.length > shown && <Button onClick={() => setShown(shown + PAGE)}>Show more</Button>}
        </>
      )}
    </div>
  );
}
