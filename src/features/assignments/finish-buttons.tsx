"use client";

import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useFinish } from "./use-finish";

/** `quiet` at the end of the page, `ask` when every step is ticked, `undo` for a finished assignment. */
export function FinishButton({ id, look }: { id: string; look: "quiet" | "ask" | "undo" }) {
  const { run, saving, error } = useFinish();
  return (
    <div className={`flex flex-col gap-2 ${look === "quiet" ? "" : "mt-3 items-start"}`}>
      <Button variant={look === "quiet" ? "quiet" : "onPastel"} disabled={saving} onClick={() => run(id, look !== "undo")}>
        {look !== "undo" && <Icon name="check" size={18} strokeWidth={2.6} />}
        {{ quiet: "Turned in, mark it finished", ask: "Yes, it’s in", undo: "Undo, it’s not finished" }[look]}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}
