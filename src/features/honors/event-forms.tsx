"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { NumberInput, TextArea, TextInput } from "@/components/ui/fields";
import { useSave } from "@/components/ui/use-save";
import { monthDayShort } from "@/lib/dates";
import { checklistDates, money, numberWord, type ClubEvent } from "@/lib/rules/honors";
import { addEvent, addSpending, deleteEvent, saveEvent } from "./actions";
import { useClub } from "./club";
import { FormEnd } from "./form-parts";

export function EventForm({ event, onDone }: { event?: ClubEvent; onDone: () => void }) {
  const { club: { today } } = useClub();
  const [title, setTitle] = useState(event?.title ?? "");
  const [date, setDate] = useState(event?.date ?? "");
  const [budget, setBudget] = useState(event?.budget != null ? String(event.budget) : "");
  const [spent, setSpent] = useState(event ? String(event.spent) : "");
  const [notes, setNotes] = useState(event?.notes ?? "");
  const { save, saving, error } = useSave();
  const router = useRouter();
  const path = usePathname();
  const input = { title, date, budget, spent, notes };
  const dates = /^20\d\d-/.test(date) && date >= today ? checklistDates(date, today) : null;
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => (event ? saveEvent(event.id, input) : addEvent(input)), onDone); }}>
      <TextInput label="Name" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      <TextInput label="Date" type="date" min={event ? undefined : today} value={date} onChange={(e) => setDate(e.target.value)} />
      <NumberInput decimals label="Budget in dollars (optional)" value={budget} onChange={(e) => setBudget(e.target.value)} />
      {event ? (
        <>
          <NumberInput decimals label="Spent so far, in dollars" value={spent} onChange={(e) => setSpent(e.target.value)} />
          <TextArea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={5000} />
          {date !== event.date && <p className="text-small text-muted">Open tasks move with the new date.</p>}
        </>
      ) : (
        <p className="text-small text-muted">
          {dates ? `${numberWord(dates.length)} checklist tasks are added, from ${monthDayShort(dates[0])} to ${monthDayShort(dates.at(-1)!)}. You can edit them after.`
            : "A checklist is added, counting back from the day. You can edit it after."}
        </p>
      )}
      <FormEnd error={error} saving={saving} saveLabel={event ? "Save" : "Create event"}
        remove={event && { question: "Delete this event and its tasks?", run: () => save(() => deleteEvent(event.id), () => {
          onDone();
          if (path !== "/honors/events") router.replace("/honors/events");
        }) }} />
    </form>
  );
}

export function SpendingForm({ event, onDone }: { event: ClubEvent; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const { save, saving, error } = useSave();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => addSpending(event.id, amount), onDone); }}>
      <p className="break-words text-muted">{event.title}: {money(event.spent)} spent so far{event.budget !== null && ` of ${money(event.budget)}`}.</p>
      <NumberInput decimals label="Amount in dollars" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <p className="text-small text-muted">This is added to the total. To correct the total, edit the event.</p>
      <FormEnd error={error} saving={saving} saveLabel="Add" />
    </form>
  );
}
