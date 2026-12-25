"use client";

import { Button } from "@/components/ui/button";
import { PastelCard } from "@/components/ui/card";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import { personWords, type HandOverHint } from "@/lib/rules/honors";
import { handOver, keepTask, takeBack } from "./actions";

export function HandOverCard({ hint }: { hint: HandOverHint }) {
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const { task, person } = hint;
  return (
    <PastelCard color="lilac">
      <h2 className="text-head font-semibold">You hold {hint.held} of {hint.open} open tasks</h2>
      <p className="text-title leading-[1.15] font-semibold tracking-[-.01em] break-words">{hint.title}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="onPastel" disabled={saving} onClick={() => save(() => handOver(task.id, person.id), () =>
          notify({ text: `Moved to ${personWords(person)}. Remember to tell them.`, undo: () => save(() => takeBack(task.id)) }))}>Hand it over</Button>
        <Button variant="outline" disabled={saving} onClick={() => save(() => keepTask(task.id), () => notify({ text: "It stays with you for a week." }))}>Not now</Button>
      </div>
      {error && <p role="alert" className="font-medium">{error}</p>}
    </PastelCard>
  );
}
