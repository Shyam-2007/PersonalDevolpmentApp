"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/chips";
import { NumberInput, TextInput } from "@/components/ui/fields";
import { useSave } from "@/components/ui/use-save";
import { aimOf, aims, type Goal } from "@/lib/rules/honors";
import { deleteGoal, pickGoals, saveGoal, setGoalDone, type GoalInput } from "./actions";
import { ChipField, FormEnd } from "./form-parts";

/** The first pick, filled in with the three aims. */
export function PickGoalsForm({ onDone }: { onDone: () => void }) {
  const [titles, setTitles] = useState(aims.map((a) => a.title));
  const { save, saving, error } = useSave();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => pickGoals(titles), onDone); }}>
      <p className="text-muted">Keep these three aims, or write your own. You can decide how to measure them later.</p>
      {titles.map((title, i) => (
        <TextInput key={i} label={`Goal ${i + 1}`} value={title} maxLength={200}
          onChange={(e) => setTitles(titles.map((t, j) => (j === i ? e.target.value : t)))} />
      ))}
      <FormEnd error={error} saving={saving} saveLabel="Save goals" />
    </form>
  );
}

export function GoalForm({ goal, onDone }: { goal?: Goal; onDone: () => void }) {
  const [title, setTitle] = useState(goal?.title ?? "");
  const [measure, setMeasure] = useState<GoalInput["measure"]>(!goal?.measured ? null : goal.target_number === null ? "done" : "number");
  const [soFar, setSoFar] = useState(goal ? String(goal.current_number) : "");
  const [target, setTarget] = useState(goal?.target_number ? String(goal.target_number) : "");
  const [unit, setUnit] = useState(goal?.unit ?? "");
  const { save, saving, error } = useSave();
  const input = { title, measure, soFar, target, unit };
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => saveGoal(goal?.id ?? null, input), onDone); }}>
      <TextInput label="Goal" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      <ChipField label="Measured by">
        <FilterChips label="Measured by" layout="fill" value={measure ?? ""} onChange={(value) => setMeasure(value as GoalInput["measure"])}
          options={[{ value: "number", label: "A number" }, { value: "done", label: "Done or not" }]} />
      </ChipField>
      {measure === null && <p className="text-small text-muted">{aimOf({ title })?.idea ?? "You can leave this and decide later."}</p>}
      {measure === "number" && (
        <>
          <div className="flex items-start gap-2">
            <NumberInput decimals label="So far" value={soFar} onChange={(e) => setSoFar(e.target.value)} />
            <NumberInput decimals label="Target" value={target} onChange={(e) => setTarget(e.target.value)} />
          </div>
          <TextInput label="What you count (optional)" placeholder="Such as people" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={40} />
        </>
      )}
      <FormEnd error={error} saving={saving} saveLabel="Save"
        remove={goal && { question: "Delete this goal? Its tasks stay on the board.", run: () => save(() => deleteGoal(goal.id), onDone) }}>
        {goal && (
          <Button disabled={saving} onClick={() => save(async () => {
            if (goal.done_at) return setGoalDone(goal.id, false);
            // Keeps what was typed above, such as the last number.
            const saved = await saveGoal(goal.id, input);
            return saved.ok ? setGoalDone(goal.id, true) : saved;
          }, onDone)}>{goal.done_at ? "Not finished after all" : "Mark goal finished"}</Button>
        )}
      </FormEnd>
    </form>
  );
}
