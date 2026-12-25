"use client";

import { useState, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import type { Meeting } from "@/lib/rules/honors";
import { saveMeeting } from "./actions";
import { useClub } from "./club";

/** Agenda box on the next meeting. On the day itself there is a box for notes too. */
export function AgendaForm({ meeting, isToday, children }: { meeting: Meeting; isToday: boolean; children?: ReactNode }) {
  const [agenda, setAgenda] = useState(meeting.agenda);
  const [notes, setNotes] = useState(meeting.notes);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      save(() => saveMeeting(meeting.id, { date: meeting.date, agenda, notes }), () => notify({ text: isToday ? "Meeting saved." : "Agenda saved." }));
    }}>
      <TextArea label="Agenda" rows={4} className="min-h-[120px]" placeholder="One topic per line" value={agenda} onChange={(e) => setAgenda(e.target.value)} maxLength={5000} />
      {isToday && <TextArea label="Notes" rows={5} placeholder="What was said and decided" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={10_000} />}
      {children}
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : isToday ? "Save agenda and notes" : "Save agenda"}</Button>
    </form>
  );
}

/** Takes the words first. The sheet then asks who and when, and only then is it saved. */
export function NewActionItem({ meetingId }: { meetingId: string }) {
  const [title, setTitle] = useState("");
  const { open } = useClub();
  return (
    <>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        open({ kind: "task", start: { title, meetingId, onSaved: () => setTitle("") } });
      }}>
        <input aria-label="New action item" placeholder="New action item" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200}
          className="min-h-12 min-w-0 flex-1 rounded-field bg-input px-3.5 text-text placeholder:text-muted" />
        <IconButton type="submit" label="Add action item" aria-haspopup="dialog" className="!size-12 bg-peach text-on-pastel"><Icon name="plus" /></IconButton>
      </form>
      <p className="text-small text-muted">Choose who and when next. It shows on the board too.</p>
    </>
  );
}

/** One line in the meeting list that opens in place. */
export function MeetingRow({ date, title, detail, status, first, children }: {
  date: ReactNode; title: string; detail: string; status: string; first: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={first ? "" : "border-t border-line"}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 py-[9px] text-left">
        {date}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-medium break-words">{title}</span>
          <span className="text-small text-muted">{detail}</span>
        </span>
        <span className="shrink-0 text-small text-muted">{status}</span>
        <Icon name={open ? "down" : "right"} size={16} className="text-muted" />
      </button>
      {open && <div className="flex flex-col gap-3 pb-3">{children}</div>}
    </div>
  );
}
