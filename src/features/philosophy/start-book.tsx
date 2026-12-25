"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { putBackBook, startBook } from "./actions";
import { EditionLink } from "./edition-link";
import { useAsked } from "./use-asked";

export type StartableBook = { id: string; title: string; total: number | null; url: string | null };

export function StartBookButton({ book, alsoReading, asked = false, variant = "quiet", label = "Start" }: {
  book: StartableBook; /** Title of a book that is already open. */ alsoReading?: string; asked?: boolean;
  variant?: "quiet" | "primary" | "onPastel" | "outline"; label?: string;
}) {
  const [open, setOpen] = useAsked(asked);
  return (
    <>
      <Button variant={variant} aria-haspopup="dialog" aria-label={label === "Start" ? `Start ${book.title}` : undefined} onClick={() => setOpen(true)}>{label}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Start ${book.title}`}>
        <StartForm book={book} alsoReading={alsoReading} onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

function StartForm({ book, alsoReading, onDone }: { book: StartableBook; alsoReading?: string; onDone: () => void }) {
  const [total, setTotal] = useState(book.total ? String(book.total) : "");
  const [start, setStart] = useState("1");
  const { save, saving, error } = useSave();
  const notify = useNotice();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      save(() => startBook(book.id, { totalPages: Number(total), startPage: Number(start) }), () => {
        onDone();
        notify({ text: `${book.title} is open.`, undo: () => void putBackBook(book.id).then((r) => notify({ text: r.ok ? "It is back on your list." : r.error })) });
      });
    }}>
      {alsoReading && <p className="break-words text-muted">You are also reading {alsoReading}. Both stay open.</p>}
      <NumberInput label="Total pages in your copy" min={1} value={total} onChange={(e) => setTotal(e.target.value)} />
      <NumberInput label="Starting page" min={1} value={start} onChange={(e) => setStart(e.target.value)} />
      <EditionLink url={book.url} />
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Starting" : "Start"}</Button>
    </form>
  );
}
