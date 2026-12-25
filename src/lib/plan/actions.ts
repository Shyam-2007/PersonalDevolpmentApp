"use server";

import { revalidatePath } from "next/cache";
import { getNow } from "@/lib/dates/now";
import { check, runAction, UserError } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { respread } from ".";

/** Ticks or unticks a class step. Used on the Assignments page and on Home. */
export async function setStepDone(stepId: string, done: boolean) {
  return runAction(async () => {
    if (typeof stepId !== "string" || !/^[0-9a-f-]{36}$/i.test(stepId)) throw new UserError("That step is not there any more. Reload the page.");
    const { db } = await requireUser();
    const { today, instant } = await getNow();
    const step = await db.from("assignment_steps").select("id, planned_date, done_at, assignments(done_at)").eq("id", stepId).maybeSingle().then(check);
    if (!step) throw new UserError("That step is not there any more. Reload the page.");
    if (step.assignments?.done_at) throw new UserError("This assignment is finished. Undo that first.");
    if (Boolean(step.done_at) !== done) {
      await db.from("assignment_steps").update(done
        // A step that had no day was done today.
        ? { done_at: instant.toISOString(), done_with_assignment: false, planned_date: step.planned_date ?? today }
        : { done_at: null, done_with_assignment: false }).eq("id", step.id).then(check);
    }
    await respread(db);
    revalidatePath("/", "layout");
    return null;
  });
}
