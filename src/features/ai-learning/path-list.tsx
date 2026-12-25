"use client";

import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectInput, TextArea, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Column } from "@/components/ui/page";
import { Sheet } from "@/components/ui/sheet";
import { Tag } from "@/components/ui/tag";
import { useSave } from "@/components/ui/use-save";
import { monthDayShort } from "@/lib/dates";
import { isVideo, stageNames } from "@/lib/rules/ai-learning";
import { addConcept, moveConcept, saveConcept, setSkipped, type ConceptInput } from "./actions";
import { ExplainBox } from "./explain-box";
import { ExternalLink } from "./external-link";
import { stages, type PathItem } from "./view";

function ConceptForm({ item, only, onDone }: { item?: PathItem; /** Shows just the resource boxes. */ only?: "resource"; onDone: () => void }) {
  const [values, setValues] = useState<ConceptInput>({
    title: item?.title ?? "", stage: item?.stage ?? 4, resourceTitle: item?.resourceTitle ?? "", resourceUrl: item?.resourceUrl ?? "", tryThis: item?.tryThis ?? "",
  });
  const { save, saving, error } = useSave();
  const set = (change: Partial<ConceptInput>) => setValues((v) => ({ ...v, ...change }));
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      save(() => (item ? saveConcept(item.id, values) : addConcept(values)), onDone);
    }}>
      {!only && (
        <>
          <TextInput label="Concept" value={values.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} />
          <SelectInput label="Stage" value={values.stage} onChange={(e) => set({ stage: Number(e.target.value) })}>
            {Object.entries(stageNames).map(([key, name]) => <option key={key} value={key}>{key}. {name}</option>)}
          </SelectInput>
        </>
      )}
      <TextInput label="Resource" value={values.resourceTitle} onChange={(e) => set({ resourceTitle: e.target.value })} maxLength={200} />
      <TextInput label="Link" type="url" inputMode="url" placeholder="https://" value={values.resourceUrl} onChange={(e) => set({ resourceUrl: e.target.value })} maxLength={2000} />
      {!only && <TextArea label="Thing to try" rows={2} value={values.tryThis} onChange={(e) => set({ tryThis: e.target.value })} maxLength={500} />}
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : item ? "Save" : "Add concept"}</Button>
    </form>
  );
}

export function AddConcept() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label="Add a concept" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="plus" size={22} /></IconButton>
      <Sheet open={open} onClose={() => setOpen(false)} title="Add a concept"><ConceptForm onDone={() => setOpen(false)} /></Sheet>
    </>
  );
}

type Mode = "look" | "explain" | "resource" | "edit";
const MarkTag = ({ mark }: { mark: NonNullable<PathItem["mark"]> }) => (
  <Tag color={mark.color}>{mark.tick && <Icon name="check" size={13} strokeWidth={3} className="mr-1 inline-block align-baseline" />}{mark.text}</Tag>
);

function ConceptSheet({ item, onClose }: { item: PathItem; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("look");
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const look = () => setMode("look");
  const title = { look: item.title, explain: item.title, resource: "Swap the resource", edit: "Edit concept" }[mode];
  // Explanations save while typing, so closing loses nothing. The key gives each form its own "throw away?" check.
  return (
    <Sheet key={mode} open onClose={mode === "resource" || mode === "edit" ? look : onClose} title={title} guard={mode === "resource" || mode === "edit"}>
      {mode === "resource" || mode === "edit" ? <ConceptForm item={item} only={mode === "resource" ? "resource" : undefined} onDone={look} />
        : mode === "explain" ? (
          <ExplainBox bare open conceptId={item.id} attempt={item.attempt} draft={item.draft} about="Your last explanation shows after you write."
            hasResource={item.resourceUrl ? (isVideo(item.resourceUrl) ? "video" : "page") : null} onDone={look} />
        ) : (
          <>
            {item.mark && <div className="-mt-1.5"><MarkTag mark={item.mark} /></div>}
            {item.answer && (
              <div className="min-w-0">
                <h3 className="font-semibold">Your explanation, {monthDayShort(item.answer.date)}</h3>
                <p className="break-words whitespace-pre-wrap text-muted">{item.answer.text}</p>
              </div>
            )}
            {item.answerHidden && <p className="text-muted">Your earlier answer shows after you explain it again on This week.</p>}
            {!item.answer && !item.answerHidden && item.tryThis && <p className="break-words text-muted">To try: {item.tryThis}</p>}
            {item.resourceUrl && <ExternalLink href={item.resourceUrl} look="quiet">Open the resource</ExternalLink>}
            {item.status === "clear" && <Button onClick={() => setMode("explain")}>Explain it again</Button>}
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => setMode("resource")}>Swap resource</Button>
              <Button onClick={() => setMode("edit")}>Edit</Button>
              <Button disabled={saving || !item.canMoveUp} onClick={() => save(() => moveConcept(item.id, -1))}>Move up</Button>
              <Button disabled={saving || !item.canMoveDown} onClick={() => save(() => moveConcept(item.id, 1))}>Move down</Button>
            </div>
            {item.status === "skipped"
              ? <Button variant="primary" disabled={saving} onClick={() => save(() => setSkipped(item.id, false))}>Bring it back</Button>
              : item.status !== "clear" && (
                <Button disabled={saving} onClick={() => save(() => setSkipped(item.id, true), () => { onClose(); notify({ text: "Skipped. Open it here to bring it back." }); })}>Skip it</Button>
              )}
            <FormError>{error}</FormError>
          </>
        )}
    </Sheet>
  );
}

/** The four stages. Opening a concept shows its explanation and what can be changed. */
export function PathList({ items }: { items: PathItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find((x) => x.id === openId);
  const cards = stages(items).map((s) => (
    <Card key={s.stage}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-head font-semibold">{s.stage}. {s.name}</h2>
        <span className="text-muted">{s.clear} of {s.total}</span>
      </div>
      {s.items.length ? (
        <ul>
          {s.items.map((item) => (
            <li key={item.id} className="border-t border-line first:border-t-0">
              <button type="button" aria-haspopup="dialog" onClick={() => setOpenId(item.id)} className="flex min-h-14 w-full items-center gap-3 py-[9px] text-left">
                <span className="w-[22px] shrink-0 text-center font-semibold text-muted">{item.number || "–"}</span>
                <span className="min-w-0 flex-1 font-medium break-words">{item.title}</span>
                {item.mark ? <MarkTag mark={item.mark} /> : <Icon name="right" size={16} className="text-muted" />}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted">Nothing in this stage yet.</p>}
    </Card>
  ));
  return (
    <>
      <Column>{cards.slice(0, 2)}</Column>
      <Column>
        {cards.slice(2)}
        <Card><p className="text-small text-muted">Open a concept to read your explanation, swap its resource, skip it or move it.</p></Card>
      </Column>
      {open && <ConceptSheet key={open.id} item={open} onClose={() => setOpenId(null)} />}
    </>
  );
}
