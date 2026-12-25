"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { checkPage } from "@/lib/rules/philosophy";
import { logPage } from "./actions";
import { useAsked } from "./use-asked";

/** `start` is the page the box begins with. */
export type LogBook = { id: string; title: string; page: number; total: number | null; start: number };

function usePageLog(book: LogBook, onDone?: () => void) {
  const [text, setText] = useState(String(book.start));
  const [problem, setProblem] = useState<string | null>(null);
  const [back, setBack] = useState<number | null>(null);
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const send = (page: number, goBack: boolean) => save(() => logPage(book.id, page, goBack), ({ finished, before }) => {
    onDone?.();
    notify(goBack ? { text: `Back on page ${page}.` } : {
      text: finished ? `You finished ${book.title}.` : `Page ${page} saved.`,
      undo: () => void logPage(book.id, before, true).then(
        (r) => notify({ text: r.ok ? `Back on page ${before}.` : r.error }), () => notify({ text: "Could not reach the app. Nothing was undone." })),
    });
  });
  return {
    text, saving, back, problem, error,
    type: (value: string) => { setText(value); setProblem(null); setBack(null); },
    submit: () => {
      const result = checkPage(text.trim() === "" ? NaN : Number(text), book.page, book.total);
      setProblem(result.kind === "error" ? result.message : null);
      setBack(result.kind === "back" ? result.page : null);
      if (result.kind === "ok") send(result.page, false);
    },
    goBack: () => { if (back !== null) send(back, true); },
    keep: () => { setBack(null); setText(String(book.start)); },
  };
}

/** The page box inside the pastel next-action block. */
export function InlinePageBox({ book, asked }: { book: LogBook; asked: boolean }) {
  const log = usePageLog(book);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const router = useRouter();
  useEffect(() => {
    if (!asked) return;
    input.current?.focus();
    input.current?.select();
    router.replace("/philosophy", { scroll: false });
  }, [asked, router]);
  const problem = log.problem ?? log.error;
  return (
    <form noValidate className="flex w-full flex-col gap-2" onSubmit={(e) => { e.preventDefault(); log.submit(); }}>
      <div className="flex items-center gap-2">
        <label className={`flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-button border-2 bg-on-pastel/10 px-3 focus-within:border-on-pastel ${problem ? "border-on-pastel" : "border-transparent"}`}>
          <span className="shrink-0">I’m on page</span>
          <input ref={input} type="number" inputMode="numeric" min={0} step={1} value={log.text} onChange={(e) => log.type(e.target.value)} onFocus={(e) => e.target.select()}
            aria-invalid={problem ? true : undefined} aria-describedby={problem ? errorId : undefined}
            className="min-h-11 w-full min-w-0 bg-transparent text-right text-[20px] font-semibold outline-none" />
        </label>
        <Button type="submit" variant="onPastel" disabled={log.saving}>Save</Button>
      </div>
      {problem && <p id={errorId} role="alert" className="flex items-center gap-1.5 text-small font-medium"><Icon name="warning" size={16} />{problem}</p>}
      {log.back !== null && (
        <div role="alertdialog" aria-label={`Go back to page ${log.back}?`} className="flex flex-col gap-2">
          <p className="font-semibold">Go back to page {log.back}?</p>
          <div className="flex gap-2">
            <Button variant="onPastel" disabled={log.saving} onClick={log.goBack}>Go back</Button>
            <Button variant="outline" onClick={log.keep}>Keep page {book.page}</Button>
          </div>
        </div>
      )}
    </form>
  );
}

function PageForm({ book, onDone }: { book: LogBook; onDone: () => void }) {
  const log = usePageLog(book, onDone);
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); log.submit(); }}>
      <p className="break-words text-muted">{book.title}. You were on page {book.page}{book.total ? ` of ${book.total}` : ""}.</p>
      <NumberInput label="I’m on page" value={log.text} onChange={(e) => log.type(e.target.value)} onFocus={(e) => e.target.select()} error={log.problem ?? undefined} />
      <FormError>{log.error}</FormError>
      {log.back !== null ? (
        <div role="alertdialog" aria-label={`Go back to page ${log.back}?`} className="flex flex-col gap-3 rounded-field border-2 border-peach p-4">
          <p className="font-semibold">Go back to page {log.back}?</p>
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" disabled={log.saving} onClick={log.goBack}>Go back</Button>
            <Button className="flex-1" onClick={log.keep}>Keep page {book.page}</Button>
          </div>
        </div>
      ) : <Button type="submit" variant="primary" disabled={log.saving}>{log.saving ? "Saving" : "Save"}</Button>}
    </form>
  );
}

/** A button that opens the page box in a sheet. */
export function LogPageButton({ book, asked = false, variant = "quiet", label = "Log my page", className }: {
  book: LogBook; asked?: boolean; variant?: "quiet" | "onPastel"; label?: string; className?: string;
}) {
  const [open, setOpen] = useAsked(asked);
  return (
    <>
      <Button variant={variant} className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>{label}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Log your page"><PageForm book={book} onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}
