"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";

/** The end of every club form: the error, Save, and for existing things Delete, which asks first. */
export function FormEnd({ error, saving, saveLabel, remove, children }: {
  error: string | null; saving: boolean; saveLabel: string;
  remove?: { question: string; run: () => void }; children?: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  if (remove && asking) {
    return (
      <>
        <FormError>{error}</FormError>
        <div role="alertdialog" aria-label={remove.question} className="flex flex-col gap-3 rounded-field border-2 border-peach p-4">
          <p className="font-semibold">{remove.question}</p>
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" autoFocus onClick={() => setAsking(false)}>Keep it</Button>
            <Button className="flex-1" disabled={saving} onClick={remove.run}>Delete it</Button>
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <FormError>{error}</FormError>
      {children}
      <div className="flex gap-2">
        {remove && <Button className="flex-1" disabled={saving} onClick={() => setAsking(true)}>Delete</Button>}
        <Button type="submit" variant="primary" className="flex-1" disabled={saving}>{saving ? "Saving" : saveLabel}</Button>
      </div>
    </>
  );
}

/** A label above a group of chips. */
export function ChipField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex flex-col gap-1.5"><span className="text-small text-muted">{label}</span>{children}</div>;
}
