"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NumberInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { saveStudySettings } from "./actions";

type Props = { dailyCap: number; stopTime: string; onClose: () => void };

export function StudySettings({ open, ...props }: Props & { open: boolean }) {
  return <Sheet open={open} onClose={props.onClose} title="Study settings"><Form {...props} /></Sheet>;
}

function Form({ dailyCap, stopTime, onClose }: Props) {
  const [cap, setCap] = useState(String(dailyCap));
  const [stop, setStop] = useState(stopTime.slice(0, 5));
  const { save, saving, error } = useSave();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      save(() => saveStudySettings({ dailyCap: Number(cap), stopTime: stop }), onClose);
    }}>
      <NumberInput label="Most minutes a day" value={cap} onChange={(e) => setCap(e.target.value)} />
      <TextInput label="Stop time" type="time" value={stop} onChange={(e) => setStop(e.target.value)} />
      <p className="text-small text-muted">Saving spreads your open steps again.</p>
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>Save</Button>
    </form>
  );
}
