"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { NumberInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { addBook, logPage, moveBook, removeBook, saveBook } from "./actions";
import { useAsked } from "./use-asked";

type Existing = { id: string; title: string; author: string; total: number | null; url: string | null; finished: boolean; page: number };

function BookForm({ existing, onDone }: { existing?: Existing; onDone: () => void }) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [author, setAuthor] = useState(existing?.author ?? "");
  const [total, setTotal] = useState(existing?.total ? String(existing.total) : "");
  const [url, setUrl] = useState(existing?.url ?? "");
  const [asking, setAsking] = useState(false);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const router = useRouter();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      const input = { title, author, totalPages: total.trim() === "" ? null : Number(total), url };
      save(() => (existing ? saveBook(existing.id, input) : addBook(input)), () => {
        onDone();
        if (!existing) notify({ text: "Added to the end of your list." });
      });
    }}>
      <TextInput label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} />
      <TextInput label="Author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={200} />
      <NumberInput label={existing ? "Total pages in your copy" : "Total pages in your copy (optional)"} min={1} value={total} onChange={(e) => setTotal(e.target.value)} />
      <TextInput label="Link to an edition (optional)" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" maxLength={2000} />
      <FormError>{error}</FormError>
      {asking ? (
        <div role="alertdialog" aria-label="Remove this book?" className="flex flex-col gap-3 rounded-field border-2 border-peach p-4">
          <p className="font-semibold">Remove this book?</p>
          <p className="text-muted">Its reading log and response go with it. Your idea cards stay.</p>
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" autoFocus onClick={() => setAsking(false)}>Keep it</Button>
            <Button className="flex-1" disabled={saving} onClick={() => save(() => removeBook(existing!.id), () => router.replace("/philosophy/bookshelf"))}>Remove it</Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            {existing && <Button className="flex-1" onClick={() => setAsking(true)}>Remove</Button>}
            <Button type="submit" variant="primary" className="flex-1" disabled={saving}>{existing ? "Save" : "Add book"}</Button>
          </div>
          {existing?.finished && existing.page > 0 && (
            <Button disabled={saving} onClick={() => save(() => logPage(existing.id, existing.page - 1, true), () => { onDone(); notify({ text: `Open again, on page ${existing.page - 1}.` }); })}>
              Not finished? Go back a page
            </Button>
          )}
        </>
      )}
    </form>
  );
}

export function AddBookButton({ look, asked = false }: { look: "icon" | "wide" | "onPastel"; asked?: boolean }) {
  const [open, setOpen] = useAsked(asked);
  const props = { "aria-haspopup": "dialog" as const, onClick: () => setOpen(true) };
  return (
    <>
      {look === "icon" ? <IconButton label="Add a book" {...props}><Icon name="plus" size={22} /></IconButton>
        : look === "wide" ? <Button {...props}><Icon name="plus" size={18} />Add a book</Button>
        : <Button variant="onPastel" {...props}>Add a book</Button>}
      <Sheet open={open} onClose={() => setOpen(false)} title="Add a book"><BookForm onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}

export function EditBookButton({ book }: { book: Existing }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label="Edit book" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="dots" strokeWidth={3} /></IconButton>
      <Sheet open={open} onClose={() => setOpen(false)} title="Edit book"><BookForm existing={book} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}

/** Changes the order of the books to read. */
export function ReorderButton({ books }: { books: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const { save, saving, error } = useSave();
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="-my-3 -mr-2 min-h-11 px-2 font-medium text-muted">Change order</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Change order">
        <ol>
          {books.map((b, i) => (
            <li key={b.id} className="flex min-h-14 items-center gap-2 border-t border-line py-[9px] first:border-t-0">
              <span className="min-w-0 flex-1 font-medium break-words">{b.title}</span>
              <IconButton label={`Move ${b.title} up`} className="bg-input" disabled={saving || i === 0} onClick={() => save(() => moveBook(b.id, -1))}><Icon name="down" className="rotate-180" /></IconButton>
              <IconButton label={`Move ${b.title} down`} className="bg-input" disabled={saving || i === books.length - 1} onClick={() => save(() => moveBook(b.id, 1))}><Icon name="down" /></IconButton>
            </li>
          ))}
        </ol>
        <FormError>{error}</FormError>
        <Button variant="primary" onClick={() => setOpen(false)}>Done</Button>
      </Sheet>
    </>
  );
}
