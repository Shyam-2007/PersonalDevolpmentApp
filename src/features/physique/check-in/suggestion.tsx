"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PastelCard } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-error";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import type { CheckInSuggestion, Target } from "@/lib/rules/physique";
import { decide } from "./actions";
import { whole } from "./summary";

export function SuggestionCard({ id, suggestion, target }: { id: string; suggestion: CheckInSuggestion; target: Target }) {
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const changes = suggestion.calories !== target.calories;
  const answer = (decision: "accepted" | "rejected") => save(
    () => decide({ id, decision, seen: { calories: suggestion.calories, carbs_g: suggestion.carbs_g } }),
    () => notify({ text: decision === "accepted" && changes ? `${whole(suggestion.calories)} kcal from today` : `Kept ${whole(target.calories)} kcal` }));
  return (
    <>
      <PastelCard color="yellow" className="!gap-3 !p-4" aria-label="Suggested change">
        <h2 className="text-[14px] font-semibold text-on-pastel-muted">{changes ? "Suggested change" : "Suggestion"}</h2>
        <p className="text-[26px] leading-8 font-semibold">{suggestion.title}</p>
        <p className="leading-[21px] text-on-pastel-muted">{suggestion.reason}</p>
        {changes && (
          <p className="leading-[21px] font-medium">
            Carbs {target.carbs_g} to {suggestion.carbs_g} g{suggestion.fat_g !== target.fat_g && `, fat ${target.fat_g} to ${suggestion.fat_g} g`}, protein stays {target.protein_g}&nbsp;g.
          </p>
        )}
        <div className="flex gap-3">
          {changes && <Button variant="onPastel" className="flex-1" disabled={saving} onClick={() => answer("accepted")}>Accept</Button>}
          {changes
            ? <Button variant="outline" className="flex-1" disabled={saving} onClick={() => answer("rejected")}>Keep {whole(target.calories)}</Button>
            : <Button variant="onPastel" className="flex-1" disabled={saving} onClick={() => answer("accepted")}>Keep {whole(target.calories)}</Button>}
        </div>
      </PastelCard>
      <FormError>{error}</FormError>
    </>
  );
}

/** Copies plain text. If the browser refuses, the text opens so it can be copied by hand. */
export function CopyButton({ text }: { text: string }) {
  const notify = useNotice();
  const [open, setOpen] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      notify({ text: "Copied, without photos" });
    } catch {
      setOpen(true);
    }
  };
  return (
    <>
      <Button className="!bg-card !text-peach" onClick={copy}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true"><path d="M8 8h13v13H8zM16 8V3H3v13h5" /></svg>
        Copy for Claude
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Copy for Claude" guard={false}>
        <p className="text-muted">Your browser did not allow copying. Select the text below and copy it.</p>
        <textarea aria-label="Check-in summary" readOnly rows={14} value={text} onFocus={(e) => e.target.select()} className="w-full rounded-field bg-input p-3 text-small" />
      </Sheet>
    </>
  );
}
