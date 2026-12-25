"use client";

import { useState } from "react";
import { TextArea, TextInput } from "@/components/ui/fields";
import { useSave } from "@/components/ui/use-save";
import type { Meeting } from "@/lib/rules/honors";
import { deleteMeeting, saveMeeting } from "./actions";
import { useClub } from "./club";
import { FormEnd } from "./form-parts";

export function MeetingForm({ meeting, onDone }: { meeting?: Meeting; onDone: () => void }) {
  const { club: { today } } = useClub();
  const [date, setDate] = useState(meeting?.date ?? "");
  const [agenda, setAgenda] = useState(meeting?.agenda ?? "");
  const [notes, setNotes] = useState(meeting?.notes ?? "");
  const { save, saving, error } = useSave();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => saveMeeting(meeting?.id ?? null, { date, agenda, notes }), onDone); }}>
      <TextInput label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <TextArea label="Agenda (optional)" rows={4} placeholder="One topic per line" value={agenda} onChange={(e) => setAgenda(e.target.value)} maxLength={5000} />
      {(notes || (date && date <= today)) && <TextArea label="Notes" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={10_000} />}
      <FormEnd error={error} saving={saving} saveLabel={meeting ? "Save" : "Add meeting"}
        remove={meeting && { question: "Delete this meeting? Its action items stay on the board.", run: () => save(() => deleteMeeting(meeting.id), onDone) }} />
    </form>
  );
}
