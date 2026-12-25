"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { addAssignment, deleteAssignment, saveAssignment } from "./actions";

type Existing = { id: string; title: string; course: string; dueDate: string };

/** Adds an assignment by hand, or changes one that was added by hand. */
function Form({ existing, onClose }: { existing?: Existing; onClose: () => void }) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [course, setCourse] = useState(existing?.course ?? "");
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? "");
  const [asking, setAsking] = useState(false);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const router = useRouter();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      const input = { title, course, dueDate };
      save(() => (existing ? saveAssignment(existing.id, input) : addAssignment(input)), () => {
        onClose();
        if (!existing) notify({ text: "Added, with two steps to start from." });
      });
    }}>
      <TextInput label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} />
      <TextInput label="Course" value={course} onChange={(e) => setCourse(e.target.value)} maxLength={120} />
      <TextInput label="Due date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      <FormError>{error}</FormError>
      {asking ? (
        <div role="alertdialog" aria-label="Delete this assignment?" className="flex flex-col gap-3 rounded-field border-2 border-peach p-4">
          <p className="font-semibold">Delete this assignment and its steps?</p>
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" autoFocus onClick={() => setAsking(false)}>Keep it</Button>
            <Button className="flex-1" disabled={saving} onClick={() => save(() => deleteAssignment(existing!.id), () => router.replace("/assignments"))}>Delete it</Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          {existing && <Button className="flex-1" onClick={() => setAsking(true)}>Delete</Button>}
          <Button type="submit" variant="primary" className="flex-1" disabled={saving}>{existing ? "Save" : "Add"}</Button>
        </div>
      )}
    </form>
  );
}

export function AssignmentButton({ look, existing }: { look: "main" | "icon" | "edit"; existing?: Existing }) {
  const [open, setOpen] = useState(false);
  const props = { onClick: () => setOpen(true), "aria-haspopup": "dialog" as const };
  return (
    <>
      {look === "main" ? <Button variant="primary" {...props}>Add one by hand</Button>
        : look === "edit" ? <Button className="bg-card" {...props}>Edit</Button>
        : <button type="button" aria-label="Add an assignment by hand" className="-my-3 -mr-3 flex size-11 shrink-0 items-center justify-center text-muted" {...props}><Icon name="plus" /></button>}
      <Sheet open={open} onClose={() => setOpen(false)} title={existing ? "Edit assignment" : "Add an assignment"}>
        <Form existing={existing} onClose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
