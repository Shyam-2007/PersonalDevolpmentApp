"use client";

import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import { setAssignmentDone } from "./actions";

/** Marks an assignment finished, with Undo in the message, or takes that back. */
export function useFinish() {
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const undo = (id: string) => save(() => setAssignmentDone(id, false), () => notify({ text: "Its steps are back in the plan." }));
  const run = (id: string, done: boolean) =>
    done ? save(() => setAssignmentDone(id, true), () => notify({ text: "Marked finished.", undo: () => undo(id) })) : undo(id);
  return { run, saving, error };
}
