"use client";

import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/chips";
import { NumberInput, SelectInput, TextArea, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import type { Enums } from "@/lib/db/rows";
import { deleteIdea, saveIdea } from "./actions";
import { useAsked } from "./use-asked";

type Stance = Enums<"stance">;
export type IdeaCard = { id: string; quote: string; meaning: string; why: string; stance: Stance; page: number | null; bookId: string | null };
/** Books to pick from, and what a new card starts with. */
export type IdeaBooks = { books: { id: string; title: string }[]; bookId: string | null; page: number | null };

export const stances: { value: Stance; label: string }[] = [
  { value: "agree", label: "Agree" }, { value: "disagree", label: "Disagree" }, { value: "unsure", label: "Unsure" },
];

function IdeaForm({ existing, from, living, onDone }: { existing?: IdeaCard; from: IdeaBooks; living?: boolean; onDone: () => void }) {
  const [quote, setQuote] = useState(existing?.quote ?? "");
  const [bookId, setBookId] = useState((existing ? existing.bookId : from.bookId) ?? "");
  const [page, setPage] = useState(String((existing ? existing.page : from.page) ?? ""));
  const [meaning, setMeaning] = useState(existing?.meaning ?? "");
  const [stance, setStance] = useState<Stance>(existing?.stance ?? "agree");
  const [why, setWhy] = useState(existing?.why ?? "");
  const [asking, setAsking] = useState(false);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      save(() => saveIdea(existing?.id ?? null, { quote, bookId: bookId || null, page: page.trim() === "" ? null : Number(page), meaning, stance, why }), () => {
        onDone();
        if (!existing) notify({ text: "Idea saved." });
      });
    }}>
      <TextArea label="Quote" rows={2} className="min-h-[76px]" placeholder="Type or paste it" value={quote} onChange={(e) => setQuote(e.target.value)} />
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-[2]">
          <SelectInput label="Book" value={bookId} onChange={(e) => { setBookId(e.target.value); if (!existing) setPage(e.target.value === from.bookId ? String(from.page ?? "") : ""); }}>
            {from.books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            <option value="">No book</option>
          </SelectInput>
        </div>
        <NumberInput label="Page" min={1} value={page} onChange={(e) => setPage(e.target.value)} />
      </div>
      <TextArea label="What it means to you" rows={2} className="min-h-[76px]" placeholder="In your own words" value={meaning} onChange={(e) => setMeaning(e.target.value)} />
      <div className="flex flex-col gap-1.5">
        <span aria-hidden="true" className="text-small text-muted">Do you agree?</span>
        <FilterChips label="Do you agree?" layout="fill" options={stances} value={stance} onChange={setStance} />
      </div>
      <TextInput label="Why? (optional)" placeholder="A sentence is enough" value={why} onChange={(e) => setWhy(e.target.value)} />
      <FormError>{error}</FormError>
      {asking ? (
        <div role="alertdialog" aria-label="Delete this idea?" className="flex flex-col gap-3 rounded-field border-2 border-peach p-4">
          <p className="font-semibold">{living ? "Delete this idea and its practice week?" : "Delete this idea?"}</p>
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" autoFocus onClick={() => setAsking(false)}>Keep it</Button>
            <Button className="flex-1" disabled={saving} onClick={() => save(() => deleteIdea(existing!.id), () => { onDone(); notify({ text: "Idea deleted." }); })}>Delete it</Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          {existing && <Button className="flex-1" onClick={() => setAsking(true)}>Delete</Button>}
          <Button type="submit" variant="primary" className="flex-1" disabled={saving}>Save idea</Button>
        </div>
      )}
    </form>
  );
}

export function NewIdeaButton({ look, from, asked = false }: { look: "icon" | "quiet" | "primary"; from: IdeaBooks; asked?: boolean }) {
  const [open, setOpen] = useAsked(asked);
  const props = { "aria-haspopup": "dialog" as const, onClick: () => setOpen(true) };
  return (
    <>
      {look === "icon" ? <IconButton label="New idea" {...props}><Icon name="plus" size={22} /></IconButton>
        : look === "quiet" ? <Button {...props}><Icon name="plus" size={18} />Save an idea</Button>
        : <Button variant="primary" {...props}>Save an idea</Button>}
      <Sheet open={open} onClose={() => setOpen(false)} title="New idea"><IdeaForm from={from} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}

export function EditIdeaButton({ idea, from, living }: { idea: IdeaCard; from: IdeaBooks; living: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label="Edit idea" className="-my-3 -mr-3 text-muted" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="dots" strokeWidth={3} /></IconButton>
      <Sheet open={open} onClose={() => setOpen(false)} title="Edit idea"><IdeaForm existing={idea} from={from} living={living} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}
