"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NumberInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { checkInSettings, moveCalories, type Target } from "@/lib/rules/physique";
import { saveTargets, setPhase, type TargetValues } from "./actions";
import { whole } from "./summary";

const { minCalories, maxCalories, maintenanceCalories, proteinRange } = checkInSettings;
const fields = [
  ["calories", "Calories", "kcal", `${whole(minCalories)} to ${whole(maxCalories)} in this phase`],
  ["protein_g", "Protein", "g", `${proteinRange[0]} to ${proteinRange[1]} g is the range to aim for`],
  ["carbs_g", "Carbs", "g", undefined], ["fat_g", "Fat", "g", undefined], ["water_oz", "Water", "oz", undefined],
] as const;

function TargetForm({ target, onDone }: { target: Target; onDone: () => void }) {
  const [text, setText] = useState(() => Object.fromEntries(fields.map(([key]) => [key, String(target[key])])) as Record<keyof TargetValues, string>);
  const { save, saving, error } = useSave();
  const number = (key: keyof TargetValues) => (text[key].trim() === "" ? NaN : Number(text[key]));
  const sum = number("protein_g") * 4 + number("carbs_g") * 4 + number("fat_g") * 9;
  return (
    <form className="flex flex-col gap-3.5" noValidate onSubmit={(e) => {
      e.preventDefault();
      save(() => saveTargets(Object.fromEntries(fields.map(([key]) => [key, number(key)])) as TargetValues), onDone);
    }}>
      {fields.map(([key, name, unit, hint]) => (
        <NumberInput key={key} label={`${name}, ${unit}`} hint={hint} value={text[key]} onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))} />
      ))}
      {!Number.isNaN(sum) && <p className="text-small text-muted">Protein, carbs and fat add up to {whole(sum)} kcal.</p>}
      <p className="text-small text-muted">New targets start today. Earlier days keep the ones they had.</p>
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Save targets"}</Button>
    </form>
  );
}

export function TargetsCard({ target }: { target: Target }) {
  const [sheet, setSheet] = useState<"edit" | "lean" | "recomp" | null>(null);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const close = () => setSheet(null);
  const maintenance = moveCalories(target, maintenanceCalories);
  const steady = target.phase === "maintenance";
  const move = (phase: "maintenance" | "recomp") => save(() => setPhase(phase), () => {
    close();
    notify({ text: phase === "maintenance" ? `Maintenance, ${whole(maintenance.calories)} kcal from today` : "Back to recomp" });
  });
  return (
    <Card>
      <div>
        <h2 className="text-head font-semibold">Daily targets</h2>
        <p className="text-small text-muted">{steady ? "Maintenance" : "Body recomp"}</p>
      </div>
      <dl className="flex flex-col gap-1.5">
        {fields.map(([key, name, unit]) => (
          <div key={key} className="flex justify-between gap-3"><dt className="text-muted">{name}</dt><dd className="font-semibold">{whole(target[key])} {unit}</dd></div>
        ))}
      </dl>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => setSheet("edit")}>Edit targets</Button>
        <Button className="flex-1" onClick={() => setSheet(steady ? "recomp" : "lean")}>{steady ? "Back to recomp" : "Lean enough"}</Button>
      </div>
      <Sheet open={sheet === "edit"} onClose={close} title="Edit targets">
        <TargetForm target={target} onDone={() => { close(); notify({ text: "Targets saved" }); }} />
      </Sheet>
      <Sheet open={sheet === "lean" || sheet === "recomp"} onClose={close} title={sheet === "recomp" ? "Back to recomp?" : "Lean enough?"}>
        {sheet === "recomp" ? (
          <p>Your numbers stay as they are. From the next check-in, the rules can suggest calorie changes again.</p>
        ) : (
          <>
            <p>
              This moves you to maintenance from today.{" "}
              {maintenance.calories === target.calories ? `Calories are already ${whole(target.calories)}, so the numbers stay the same.`
                : `Calories go from ${whole(target.calories)} to ${whole(maintenance.calories)}, and carbs from ${target.carbs_g} to ${maintenance.carbs_g} g.`}
              {" "}Protein stays at {target.protein_g} g.
            </p>
            <p className="text-muted">Check-ins stop suggesting calorie changes until you go back to recomp.</p>
          </>
        )}
        <FormError>{error}</FormError>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={close}>Not now</Button>
          <Button variant="primary" className="flex-1" disabled={saving} onClick={() => move(sheet === "recomp" ? "recomp" : "maintenance")}>
            {sheet === "recomp" ? "Go back" : "Yes, move"}
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
