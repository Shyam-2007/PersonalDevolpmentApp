"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import { setStepDone } from "@/lib/plan/actions";
import { doOneFromTomorrow } from "./actions";

export function DoneButton({ stepId, title }: { stepId: string; title: string }) {
  const { save, saving, error } = useSave();
  const notify = useNotice();
  return (
    <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-1">
      <Button variant="onPastel" disabled={saving} aria-label={`Done: ${title}`}
        onClick={() => save(() => setStepDone(stepId, true), () => notify({ text: "Step done.", undo: () => save(() => setStepDone(stepId, false)) }))}>
        <Icon name="check" size={18} strokeWidth={2.6} />Done
      </Button>
      {error && <p role="alert" className="text-small font-medium">{error}</p>}
    </div>
  );
}

export function TomorrowButton() {
  const { save, saving, error } = useSave();
  return (
    <div className="mt-3 flex flex-col items-start gap-1.5">
      <Button variant="onPastel" disabled={saving} onClick={() => save(doOneFromTomorrow)}>Do one from tomorrow</Button>
      {error && <p role="alert" className="font-medium">{error}</p>}
    </div>
  );
}
