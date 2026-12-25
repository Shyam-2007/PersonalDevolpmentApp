"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { useSave } from "@/components/ui/use-save";
import { mediumDate } from "@/lib/dates";
import { deleteSleep, saveSleep } from "./sleep-actions";

export type NightTimes = { date: string; asleep: string; awake: string; logged: boolean };

/** Two clock times, already filled with the last ones, so accepting them takes one tap. */
export function SleepForm({ nights, start, pickDay = false, onDone }: {
  /** Newest first. */
  nights: NightTimes[]; start?: string; pickDay?: boolean; onDone?: () => void;
}) {
  const [date, setDate] = useState(start ?? nights[0].date);
  const night = nights.find((n) => n.date === date) ?? nights[0];
  const [asleep, setAsleep] = useState(night.asleep);
  const [awake, setAwake] = useState(night.awake);
  const { save, saving, error } = useSave();
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      // "Today" is decided by the server, so a page left open since yesterday still saves to the right morning.
      save(() => saveSleep({ wakeDate: date === nights[0].date ? null : date, asleep, awake }), onDone);
    }}>
      {pickDay && (
        <SelectInput label="Morning of" value={date} onChange={(e) => {
          const next = nights.find((n) => n.date === e.target.value)!;
          setDate(next.date); setAsleep(next.asleep); setAwake(next.awake);
        }}>
          {nights.map((n, i) => <option key={n.date} value={n.date}>{i === 0 ? "Today" : mediumDate(n.date)}{n.logged ? "" : ", not logged"}</option>)}
        </SelectInput>
      )}
      <div className="flex gap-2">
        <TextInput type="time" label="Asleep" value={asleep} onChange={(e) => setAsleep(e.target.value)} required />
        <TextInput type="time" label="Awake" value={awake} onChange={(e) => setAwake(e.target.value)} required />
      </div>
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Save sleep"}</Button>
      {pickDay && night.logged && <Button disabled={saving} onClick={() => save(() => deleteSleep(date), onDone)}>Delete this night</Button>}
    </form>
  );
}
