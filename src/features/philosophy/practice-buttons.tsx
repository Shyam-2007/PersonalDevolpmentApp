"use client";

import { startTransition, useOptimistic, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { closePractice, setPracticeToday, startPractice } from "./actions";
import { useAsked } from "./use-asked";
import { Icon } from "@/components/ui/icon";

type Day = { date: string; letter: string; name: string; done: boolean; isToday: boolean };

/** The seven boxes and the button for today. */
export function PracticeDays({ id, days, over }: { id: string; days: Day[]; over: boolean }) {
  const saved = days.some((d) => d.isToday && d.done);
  const [doneToday, setDoneToday] = useOptimistic(saved);
  const notify = useNotice();
  const toggle = () => startTransition(async () => {
    setDoneToday(!doneToday);
    const result = await setPracticeToday(id, !doneToday).catch(() => ({ ok: false as const, error: "That did not save. Check your connection and try again." }));
    if (!result.ok) notify({ text: result.error });
  });
  return (
    <>
      <ul className="flex justify-between">
        {days.map((d) => {
          const done = d.isToday ? doneToday : d.done;
          return (
            <li key={d.date} className="w-10 text-center">
              <span className={`mx-auto flex size-9 items-center justify-center rounded-field border-2 ${done ? "border-mint bg-mint text-on-pastel" : d.isToday ? "border-text" : "border-track"}`}>
                {done && <Icon name="check" size={18} strokeWidth={3} />}
              </span>
              <span aria-hidden="true" className={`text-small ${d.isToday ? "font-semibold" : "text-muted"}`}>{d.letter}</span>
              <span className="sr-only">{d.name}{done ? ", done" : ""}</span>
            </li>
          );
        })}
      </ul>
      {!over && <Button onClick={toggle}>{doneToday ? "Done today. Tap to undo" : "I did this today"}</Button>}
    </>
  );
}

/** Asks how a finished week went. */
export function PracticeNoteButton({ id, line, doneCount, variant, asked = false }: {
  id: string; line: string; doneCount: number; variant: "onPastel" | "primary"; asked?: boolean;
}) {
  const [open, setOpen] = useAsked(asked);
  const [note, setNote] = useState("");
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const close = (text: string) => save(() => closePractice(id, text), () => { setOpen(false); notify({ text: text.trim() ? "Note saved." : "Week closed." }); });
  return (
    <>
      <Button variant={variant} aria-haspopup="dialog" onClick={() => setOpen(true)}>Write a note</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="How did it go?">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); close(note); }}>
          <p className="break-words text-muted">“{line}” You did it {doneCount} of 7 days.</p>
          <TextArea label="Your note" rows={4} placeholder="What changed, and will you keep it?" value={note} onChange={(e) => setNote(e.target.value)} />
          <FormError>{error}</FormError>
          <Button type="submit" variant="primary" disabled={saving || !note.trim()}>Save note</Button>
          <Button disabled={saving} onClick={() => close("")}>Close without a note</Button>
        </form>
      </Sheet>
    </>
  );
}

/** Starts a week with an idea. Asks first when another idea is still open. */
export function LiveItButton({ ideaId, current }: { ideaId: string; /** The idea being lived now. */ current: string | null }) {
  const [asking, setAsking] = useState(false);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const start = () => save(() => startPractice(ideaId), () => { setAsking(false); notify({ text: "Your 7 days start today." }); });
  return (
    <>
      <Button disabled={saving} onClick={() => (current ? setAsking(true) : start())}>Live it for a week</Button>
      {!asking && <FormError>{error}</FormError>}
      <Sheet open={asking} onClose={() => setAsking(false)} title="Switch to this idea?">
        <p className="break-words text-muted">One idea runs at a time. This ends “{current}”</p>
        <FormError>{error}</FormError>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => setAsking(false)}>Keep going</Button>
          <Button variant="primary" className="flex-1" disabled={saving} onClick={start}>Switch</Button>
        </div>
      </Sheet>
    </>
  );
}
