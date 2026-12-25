"use client";

import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card, PastelCard } from "@/components/ui/card";
import { TextArea, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { addProject, finishProject, saveNote } from "./actions";

function AddForm({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const { save, saving, error } = useSave();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => addProject({ title, goal }), onClose); }}>
      <p className="text-muted">Pick something small you could finish in about 4 hours.</p>
      <TextInput label="Name" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      <TextArea label="What should it do?" rows={2} value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={500} />
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Add project"}</Button>
    </form>
  );
}

/** Opens the form for a new monthly project. While one is active it says so instead. */
export function AddProject({ look, activeTitle }: { look: "main" | "icon"; activeTitle?: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      {look === "icon"
        ? <IconButton label="Add a project" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="plus" size={22} /></IconButton>
        : <Button variant="primary" aria-haspopup="dialog" onClick={() => setOpen(true)}>Add a project</Button>}
      <Sheet open={open} onClose={close} title="Add a project">
        {activeTitle
          ? <><p className="break-words text-muted">Finish {activeTitle} first. One project at a time keeps it small.</p><Button variant="primary" onClick={close}>OK</Button></>
          : <AddForm onClose={close} />}
      </Sheet>
    </>
  );
}

function NoteForm({ id, note, onClose }: { id: string; note: string; onClose: () => void }) {
  const [text, setText] = useState(note);
  const { save, saving, error } = useSave();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => saveNote(id, text), onClose); }}>
      <TextArea label="Where are you with it?" hint="This replaces the last note." rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Save note"}</Button>
    </form>
  );
}
export function NoteButton({ id, title, note, variant }: { id: string; title: string; note: string; variant: "onPastel" | "quiet" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} aria-haspopup="dialog" onClick={() => setOpen(true)}>Write a note</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Note on ${title}`}><NoteForm id={id} note={note} onClose={() => setOpen(false)} /></Sheet>
    </>
  );
}

function FinishForm({ id, title }: { id: string; title: string }) {
  const [built, setBuilt] = useState("");
  const [broke, setBroke] = useState("");
  const [learned, setLearned] = useState("");
  const [url, setUrl] = useState("");
  const [tried, setTried] = useState(false);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const needed = (value: string) => (tried && !value.trim() ? "Write a sentence or two." : undefined);
  return (
    <Card>
      <h2 className="text-head font-semibold break-words">Finish {title}</h2>
      <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (broke.trim() && learned.trim()) save(() => finishProject(id, { built, broke, learned, url }), () => notify({ text: "Project finished." }));
      }}>
        <TextInput label="What did you build?" value={built} onChange={(e) => setBuilt(e.target.value)} maxLength={2000} />
        <TextArea label="What broke? (needed)" placeholder="A sentence or two" value={broke} error={needed(broke)} onChange={(e) => setBroke(e.target.value)} maxLength={2000} />
        <TextArea label="What did you learn? (needed)" placeholder="A sentence or two" value={learned} error={needed(learned)} onChange={(e) => setLearned(e.target.value)} maxLength={2000} />
        <TextInput label="Link (optional)" type="url" inputMode="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} />
        <FormError>{error}</FormError>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Finish project"}</Button>
      </form>
    </Card>
  );
}

/** This month's project. The finish form shows only after "Finish it". */
export function MonthProject({ id, title, detail, note }: { id: string; title: string; detail: string; note: string }) {
  const [finishing, setFinishing] = useState(false);
  return (
    <>
      <PastelCard color="blue">
        <h2 className="text-head font-semibold">This month</h2>
        <p className="text-title leading-[1.15] font-semibold tracking-[-.01em] break-words">{title}</p>
        <p className="break-words text-on-pastel-muted">{detail}</p>
        {note && <div className="mt-1.5 min-w-0"><h3 className="font-semibold">Latest note</h3><p className="break-words whitespace-pre-wrap text-on-pastel-muted">{note}</p></div>}
        <div className="mt-3 flex flex-wrap gap-2">
          <NoteButton id={id} title={title} note={note} variant="onPastel" />
          <Button variant="outline" aria-expanded={finishing} onClick={() => setFinishing(!finishing)}>{finishing ? "Not finished yet" : "Finish it"}</Button>
        </div>
      </PastelCard>
      {finishing && <FinishForm id={id} title={title} />}
    </>
  );
}
