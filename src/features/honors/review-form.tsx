"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AutoSaveTextArea } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import { finishReview, saveAnswer, type Answer } from "./actions";

const questions: { key: Answer; label: string }[] = [
  { key: "moved", label: "1. What moved each goal?" }, { key: "stuck", label: "2. What is stuck?" }, { key: "hand_off", label: "3. What can you hand off?" },
];

/** Three short answers, saved while typing. "Finish review" closes the week. */
export function ReviewForm({ week, answers, finished }: { week: string; answers: Record<Answer, string>; finished: boolean }) {
  const latest = useRef(answers);
  const [locked, setLocked] = useState(false);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const router = useRouter();
  return (
    <Card>
      {questions.map(({ key, label }) => (
        <AutoSaveTextArea key={key} label={label} rows={3} placeholder="A sentence is enough" initial={answers[key]}
          onSave={(text) => saveAnswer(week, key, text)} onChange={(text) => { latest.current = { ...latest.current, [key]: text }; }} />
      ))}
      <FormError>{error}</FormError>
      <Button variant="primary" disabled={saving || locked} onClick={() => save(() => finishReview(week, latest.current), () => {
        setLocked(true);
        notify({ text: finished ? "Review saved." : "Review finished." });
        router.push("/honors");
      })}>{saving ? "Saving" : finished ? "Done" : "Finish review"}</Button>
      <p className="text-center text-small text-muted">Saved as you type</p>
    </Card>
  );
}
