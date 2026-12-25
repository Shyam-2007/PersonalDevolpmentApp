"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { AutoSaveTextArea } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import { count, countWords } from "@/lib/rules/philosophy";
import { finishResponse, saveResponsePart, type ResponsePart } from "./actions";

/** The one page about a finished book. Every part saves while typing, and "Save response" marks it done. */
export function ResponseForm({ bookId, author, initial, finished }: {
  bookId: string; author: string; initial: Record<ResponsePart, string>; finished: boolean;
}) {
  const [parts, setParts] = useState(initial);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const box = (part: ResponsePart, label: string, placeholder: string, rows: number) => (
    // The box ends with a line for "Saved", so the usual gap would be twice as big.
    <div className="-mb-2.5 flex">
      <AutoSaveTextArea label={label} placeholder={placeholder} rows={rows} initial={initial[part]}
        onChange={(value) => setParts((p) => ({ ...p, [part]: value }))} onSave={(value) => saveResponsePart(bookId, part, value)} />
    </div>
  );
  return (
    <Card id="response" className="scroll-mt-4">
      <CardHeader title="Your response" />
      {box("claim", "1. The book’s main claim", "What is it saying?", 3)}
      {box("argument", "2. Your argument, for or against", "Do you buy it? Give your best reason.", 5)}
      {box("best_reply", "3. The best reply to you", `What would ${author || "the author"} say back?`, 3)}
      <FormError>{error}</FormError>
      {!finished && <Button variant="primary" disabled={saving} onClick={() => save(() => finishResponse(bookId, parts), () => notify({ text: "Your one page is done." }))}>Save response</Button>}
      <p className="text-center text-small text-muted">{count(countWords(...Object.values(parts)), "word")}{finished ? "" : " so far"}. Saved as you type.</p>
    </Card>
  );
}
