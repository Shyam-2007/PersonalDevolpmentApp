"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AutoSaveTextArea } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import { monthDayShort, weekdayName } from "@/lib/dates";
import { giveResult, saveDraft, type Outcome } from "./actions";

export type ExplainProps = {
  conceptId: string; attempt: number; draft: string;
  /** Smaller line under the heading, when it is not obvious which concept this is. */
  about?: string;
  hasResource: "video" | "page" | null;
  /** False once the answer is given. The message about it stays until OK. */
  open: boolean;
  className?: string;
  /** Inside a sheet, without its own card. */
  bare?: boolean; onDone?: () => void;
};
export const explainId = (conceptId: string) => `explain-${conceptId}`;

/** Shyam's own words, saved while typing, then "Clear" or "Not yet". The app never grades it. */
export function ExplainBox({ conceptId, attempt, draft, about, hasResource, open, className = "", bare = false, onDone }: ExplainProps) {
  const [text, setText] = useState(draft);
  const [missing, setMissing] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (outcome) heading.current?.focus(); }, [outcome]);

  const look = bare ? "!bg-transparent !p-0 !rounded-none" : "";
  if (outcome) {
    const { backOn, withNew, earlier } = outcome;
    return (
      <Card className={`${look} ${className}`} role="status">
        <h2 ref={heading} tabIndex={-1} className="text-head font-semibold outline-none">{backOn ? "Saved" : "Clear"}</h2>
        <p className="text-muted">
          {backOn
            ? `This one comes back on ${weekdayName(backOn)}, ${monthDayShort(backOn)}${withNew ? ", next to the new concept" : ""}.${hasResource === "video" ? " Watching the video once more first is fine." : hasResource ? " Reading the page once more first is fine." : ""}`
            : earlier ? "This one is done. Here is your earlier answer, to compare." : "This one is done."}
        </p>
        {earlier && (
          <div className="min-w-0">
            <h3 className="font-semibold">Your earlier answer, {monthDayShort(earlier.date)}</h3>
            <p className="break-words whitespace-pre-wrap text-muted">{earlier.text}</p>
          </div>
        )}
        <Button variant="primary" onClick={() => { setOutcome(null); onDone?.(); }}>OK</Button>
      </Card>
    );
  }
  if (!open) return null;

  const give = (result: "clear" | "not_yet") => {
    if (!text.trim()) return setMissing(true);
    save(() => giveResult({ conceptId, attempt, text, result }), (data) => {
      if (data.result === "clear" && !data.earlier) {
        notify({ text: "Saved as clear." });
        onDone?.();
      } else setOutcome(data);
    });
  };
  return (
    <Card id={bare ? undefined : explainId(conceptId)} className={`scroll-mt-4 ${look} ${className}`}>
      {!bare && <h2 className="text-head font-semibold">Explain it back</h2>}
      {about && <p className={`text-small break-words text-muted ${bare ? "" : "-mt-2"}`}>{about}</p>}
      {/* The heading already names the box, so its label is only read aloud. */}
      <div className="[&_label]:sr-only [&_textarea]:field-sizing-content [&_textarea]:min-h-[132px]">
        <AutoSaveTextArea key={attempt} label={`Your explanation${about ? `: ${about}` : ""}`} rows={5} initial={draft} placeholder="A few sentences in your own words"
          onChange={(value) => { setText(value); setMissing(false); }}
          onSave={(value) => saveDraft({ conceptId, attempt, text: value })} />
      </div>
      <p className="-mt-3 text-small text-muted">Saved as you type. Could you explain this to a friend?</p>
      <FormError>{missing ? "Write a sentence or two first." : error}</FormError>
      <div className="flex gap-2">
        <Button className="flex-1" disabled={saving} onClick={() => give("not_yet")}>Not yet</Button>
        <Button variant="primary" className="flex-1" disabled={saving} onClick={() => give("clear")}>Clear</Button>
      </div>
      <p className="text-small text-muted">“Not yet” brings it back next week.</p>
    </Card>
  );
}
