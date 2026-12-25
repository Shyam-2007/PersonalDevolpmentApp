"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import type { HonorsNext } from "@/lib/rules/honors";
import { setTaskDone, snoozeGoal } from "./actions";
import { OpenButton } from "./open-buttons";

/** The buttons in the "Next" block. Which ones depends on the rule that matched. */
export function NextButtons({ next, task, goal }: HonorsNext) {
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const label = next.buttonLabel;
  if (!label) return null;

  let buttons;
  if (next.key === "no-goals") buttons = <OpenButton variant="onPastel" sheet={{ kind: "pick-goals" }}>{label}</OpenButton>;
  else if (next.key === "assign-overdue-task") buttons = <OpenButton variant="onPastel" sheet={{ kind: "task", task }}>{label}</OpenButton>;
  else if (task) {
    buttons = (
      <>
        <Button variant="onPastel" disabled={saving}
          onClick={() => save(() => setTaskDone(task.id, true), () => notify({ text: "Task done.", undo: () => save(() => setTaskDone(task.id, false)) }))}>{label}</Button>
        <OpenButton variant="outline" sheet={{ kind: "task", task }}>New date</OpenButton>
      </>
    );
  } else if (goal) {
    buttons = (
      <>
        <OpenButton variant="onPastel" sheet={{ kind: "goal", goal }}>{label}</OpenButton>
        <Button variant="outline" disabled={saving} onClick={() => save(() => snoozeGoal(goal.id), () => notify({ text: "You will be asked again in a week." }))}>Not now</Button>
      </>
    );
  } else buttons = <ButtonLink variant="onPastel" href={next.href}>{label}</ButtonLink>;
  return <>{buttons}{error && <p role="alert" className="w-full font-medium">{error}</p>}</>;
}
