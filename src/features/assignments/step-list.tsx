"use client";

import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { NumberInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { TickRow } from "@/components/ui/tick-row";
import { useSave } from "@/components/ui/use-save";
import { addStep, deleteStep, restoreStep, saveStep } from "./actions";
import { setStepDone } from "@/lib/plan/actions";

export type DetailStep = { id: string; title: string; minutes: number; position: number; detail: string; day: string | null; movedByHand: boolean; done: boolean };

/** An assignment's steps, with a form to add or change one. */
export function StepList({ assignmentId, steps, today, finished }: { assignmentId: string; steps: DetailStep[]; today: string; finished: boolean }) {
  const [editing, setEditing] = useState<DetailStep | "new" | null>(null);
  const close = () => setEditing(null);
  return (
    <Card id="steps" className="scroll-mt-4">
      <CardHeader title="Steps" />
      {steps.length === 0 && <p className="text-muted">No steps yet. Add a small one to get started.</p>}
      <div>
        {steps.map((s, i) => (
          <TickRow key={s.id} first={i === 0} done={s.done} title={s.title} detail={s.detail} disabled={finished}
            onToggle={(done) => setStepDone(s.id, done)}
            trailing={finished ? `${s.minutes} min` : (
              <span className="flex items-center gap-3">
                {s.minutes} min
                <IconButton label={`Edit step: ${s.title}`} aria-haspopup="dialog" className="-my-3 -mr-3 -ml-2 text-muted" onClick={() => setEditing(s)}>
                  <Icon name="dots" strokeWidth={3} />
                </IconButton>
              </span>
            )} />
        ))}
      </div>
      {!finished && <Button aria-haspopup="dialog" onClick={() => setEditing("new")}><Icon name="plus" size={18} />Add a step</Button>}
      <Sheet open={editing !== null} onClose={close} title={editing === "new" ? "Add a step" : "Edit step"}>
        <StepForm assignmentId={assignmentId} step={editing === "new" ? null : editing} today={today} onClose={close} />
      </Sheet>
    </Card>
  );
}

function StepForm({ assignmentId, step, today, onClose }: { assignmentId: string; step: DetailStep | null; today: string; onClose: () => void }) {
  const [title, setTitle] = useState(step?.title ?? "");
  const [minutes, setMinutes] = useState(step ? String(step.minutes) : "25");
  const [day, setDay] = useState(step?.day ?? "");
  const { save, saving, error } = useSave();
  const notify = useNotice();

  const remove = (s: DetailStep) => save(() => deleteStep(s.id), () => {
    onClose();
    notify({ text: "Step deleted.", undo: () => void restoreStep({ assignmentId, ...s }).then((r) => notify({ text: r.ok ? "The step is back." : r.error })) });
  });
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      const input = { title, minutes: Number(minutes), day };
      save(() => (step ? saveStep(step.id, input) : addStep(assignmentId, input)), onClose);
    }}>
      <TextInput label="What to do" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      <div className="flex items-start gap-2">
        <NumberInput label="Minutes" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        <TextInput label="Day" type="date" min={today} value={day} disabled={step?.done} onChange={(e) => setDay(e.target.value)} />
      </div>
      <p className="text-small text-muted">
        {step?.done ? "This step is done, so it stays on its day."
          : `A step you move by hand stays on that day.${!step || step.movedByHand ? " Leave the day empty to let the app pick it." : ""}`}
      </p>
      <FormError>{error}</FormError>
      <div className="flex gap-2">
        {step && <Button className="flex-1" disabled={saving} onClick={() => remove(step)}>Delete</Button>}
        <Button type="submit" variant="primary" className="flex-1" disabled={saving}>{step ? "Save" : "Add"}</Button>
      </div>
    </form>
  );
}
