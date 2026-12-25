"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/chips";
import { NumberInput, TextArea } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { saveAnswers, type Answers } from "./actions";
import type { CheckIn } from "./data";

const scale = ["1", "2", "3", "4", "5"].map((n) => ({ value: n, label: n }));
const questions = [["energy", "Energy", "1 is very low, 5 is great"], ["hunger", "Hunger", "1 is never hungry, 5 is always hungry"], ["sleep", "Sleep", "1 is poor, 5 is great"]] as const;

function AnswersForm({ checkIn, onDone }: { checkIn: CheckIn | null; onDone?: () => void }) {
  const text = (n: number | null | undefined) => (n == null ? "" : String(n));
  const [values, setValues] = useState<Answers>({
    waist: text(checkIn?.waist_in), energy: text(checkIn?.energy), hunger: text(checkIn?.hunger), sleep: text(checkIn?.sleep),
    pain: checkIn?.pain ?? false, notes: checkIn?.notes ?? "",
  });
  const { save, saving, error } = useSave();
  const set = (change: Partial<Answers>) => setValues((v) => ({ ...v, ...change }));
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); save(() => saveAnswers(values), onDone); }}>
      <NumberInput label="Waist at the navel, inches" decimals value={values.waist} onChange={(e) => set({ waist: e.target.value })} />
      {questions.map(([key, name, hint]) => (
        <div key={key} className="flex flex-col gap-1.5">
          <p className="text-small text-muted"><span className="font-medium text-text">{name}.</span> {hint}</p>
          <FilterChips label={name} options={scale} value={values[key]} onChange={(v) => set({ [key]: v })} layout="fill" />
        </div>
      ))}
      <div className="flex flex-col gap-1.5">
        <p className="text-small text-muted">Any pain?</p>
        <FilterChips label="Any pain?" options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]} layout="fill"
          value={values.pain ? "yes" : "no"} onChange={(v) => set({ pain: v === "yes" })} />
      </div>
      <TextArea label="Notes: where it hurts, or anything unusual" value={values.notes} maxLength={5000} onChange={(e) => set({ notes: e.target.value })} />
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Working it out" : "See the suggestion"}</Button>
    </form>
  );
}

export function QuestionsCard({ checkIn, due }: { checkIn: CheckIn | null; due: string }) {
  return (
    <Card>
      <div>
        <h2 className="text-head font-semibold">How were the last 2 weeks?</h2>
        <p className="text-muted">{due}</p>
      </div>
      <AnswersForm checkIn={checkIn} />
    </Card>
  );
}

/** The saved answers, with an edit form while the check-in is undecided. */
export function AnswersCard({ checkIn, editable }: { checkIn: CheckIn; editable: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <h2 className="text-head font-semibold">Your answers</h2>
      <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5">
        {questions.map(([key, name]) => (
          <div key={key} className="flex justify-between gap-2"><dt className="text-muted">{name}</dt><dd className="font-semibold">{checkIn[key] === null ? "Not given" : `${checkIn[key]} of 5`}</dd></div>
        ))}
        <div className="flex justify-between gap-2"><dt className="text-muted">Pain</dt><dd className="font-semibold">{checkIn.pain ? "Yes" : "No"}</dd></div>
      </dl>
      {checkIn.notes && <p className="break-words whitespace-pre-wrap text-muted">{checkIn.notes}</p>}
      {editable && (
        <>
          <Button onClick={() => setOpen(true)}>Edit answers</Button>
          <Sheet open={open} onClose={() => setOpen(false)} title="Edit answers"><AnswersForm checkIn={checkIn} onDone={() => setOpen(false)} /></Sheet>
        </>
      )}
    </Card>
  );
}
