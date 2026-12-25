"use client";

import { useState } from "react";
import { SelectInput, TextArea, TextInput } from "@/components/ui/fields";
import { useSave } from "@/components/ui/use-save";
import { monthDayShort } from "@/lib/dates";
import type { HandoverNote } from "@/lib/rules/honors";
import { deleteNote, saveNote } from "./actions";
import { useClub } from "./club";
import { FormEnd } from "./form-parts";

export function NoteForm({ note, eventId = "", onDone }: { note?: HandoverNote; eventId?: string; onDone: () => void }) {
  const { club: { events } } = useClub();
  const start = events.find((e) => e.id === eventId);
  const [title, setTitle] = useState(note?.title ?? start?.title ?? "");
  const [event, setEvent] = useState(note?.event_id ?? start?.id ?? "");
  const [worked, setWorked] = useState(note?.worked ?? "");
  const [change, setChange] = useState(note?.change ?? "");
  const [details, setDetails] = useState(note?.details ?? "");
  const { save, saving, error } = useSave();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      save(() => saveNote(note?.id ?? null, { title, eventId: event, worked, change, details }), onDone);
    }}>
      <SelectInput label="Event (optional)" value={event} onChange={(e) => {
        setEvent(e.target.value);
        if (!title.trim()) setTitle(events.find((x) => x.id === e.target.value)?.title ?? "");
      }}>
        <option value="">No event</option>
        {[...events].reverse().map((e) => <option key={e.id} value={e.id}>{e.title}, {monthDayShort(e.date)}</option>)}
      </SelectInput>
      <TextInput label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      <TextArea label="What worked" rows={2} value={worked} onChange={(e) => setWorked(e.target.value)} maxLength={5000} />
      <TextArea label="What to change" rows={2} value={change} onChange={(e) => setChange(e.target.value)} maxLength={5000} />
      <TextArea label="Details" rows={2} hint="Such as room size, costs or where a form is. No contact details." value={details} onChange={(e) => setDetails(e.target.value)} maxLength={5000} />
      <FormEnd error={error} saving={saving} saveLabel="Save note"
        remove={note && { question: "Delete this note?", run: () => save(() => deleteNote(note.id), onDone) }} />
    </form>
  );
}
