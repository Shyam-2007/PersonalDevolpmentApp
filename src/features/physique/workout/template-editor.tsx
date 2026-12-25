"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NumberInput, SelectInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Page } from "@/components/ui/page";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { deleteTemplate, saveTemplate } from "./actions";
import { ExercisePicker, muscleLine, usePreloadedExercises } from "./picker";
import { DEFAULT_REST, type Exercise, type Template } from "@/lib/physique/workout/rules";

type Item = { id: string; exerciseId: string; sets: string; min: string; max: string; rest: number };
const back = "/physique/workout";
const restChoices = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];
const restName = (s: number) => (s === 0 ? "None" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

export function TemplateEditor({ template, exercises }: { template: Template | null; exercises: Record<string, Exercise> }) {
  const [id] = useState(() => template?.id ?? null);
  const [name, setName] = useState(template?.name ?? "");
  const [items, setItems] = useState<Item[]>(() => (template?.items ?? []).map((i) => ({
    id: i.id, exerciseId: i.exerciseId, sets: String(i.sets), min: String(i.repsMin), max: String(i.repsMax), rest: i.rest })));
  const [known, setKnown] = useState(exercises);
  const [changed, setChanged] = useState(false);
  const [newId, setNewId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"add" | "delete" | "leave" | null>(null);
  const { save, saving, error } = useSave();
  const removing = useSave();
  const router = useRouter();
  const notify = useNotice();
  usePreloadedExercises();

  useEffect(() => {
    if (!changed) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [changed]);

  const edit = (next: Item[]) => { setItems(next); setChanged(true); };
  const change = (itemId: string, values: Partial<Item>) => edit(items.map((i) => (i.id === itemId ? { ...i, ...values } : i)));
  function move(index: number, by: number) {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    edit(next);
  }
  const n = (text: string) => (text.trim() === "" ? 0 : Number(text));

  return (
    <Page>
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-3">
        <div onClickCapture={(e) => {
          if (changed && (e.target as Element).closest("a")) { e.preventDefault(); e.stopPropagation(); setSheet("leave"); }
        }}>
          <PageHeader title={template ? "Edit template" : "New template"} back={{ href: back, label: "Back to Workout" }} />
        </div>
        <form className="flex flex-col gap-3" onSubmit={(e) => {
          e.preventDefault();
          const templateId = id ?? newId ?? crypto.randomUUID();
          setNewId(templateId);
          save(() => saveTemplate({
            id: templateId, isNew: !template, name,
            items: items.map((i) => ({ id: i.id, exerciseId: i.exerciseId, sets: n(i.sets), repsMin: n(i.min), repsMax: n(i.max), rest: i.rest })),
          }), () => { setChanged(false); notify({ text: "Template saved" }); router.push(back); });
        }}>
          <Card>
            <TextInput label="Name" maxLength={80} placeholder="Such as Push day" value={name} onChange={(e) => { setName(e.target.value); setChanged(true); }} />
          </Card>
          {items.map((item, index) => {
            const exercise = known[item.exerciseId];
            const title = exercise?.name ?? "Exercise";
            return (
              <Card key={item.id} aria-label={title}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 pt-1">
                    <h2 className="text-head font-semibold break-words">{title}</h2>
                    {exercise && <p className="text-small text-muted">{muscleLine(exercise)}</p>}
                  </div>
                  <div className="-mt-1 -mr-2.5 flex shrink-0">
                    <IconButton label={`Move ${title} up`} className="text-muted disabled:opacity-30" disabled={index === 0} onClick={() => move(index, -1)}><Icon name="down" className="rotate-180" /></IconButton>
                    <IconButton label={`Move ${title} down`} className="text-muted disabled:opacity-30" disabled={index === items.length - 1} onClick={() => move(index, 1)}><Icon name="down" /></IconButton>
                    <IconButton label={`Remove ${title}`} className="text-muted" onClick={() => edit(items.filter((i) => i.id !== item.id))}><Icon name="trash" /></IconButton>
                  </div>
                </div>
                <div className="grid grid-cols-[1fr_1fr_1fr_1.4fr] items-end gap-2">
                  <NumberInput label="Sets" max={20} value={item.sets} onChange={(e) => change(item.id, { sets: e.target.value })} />
                  <NumberInput label="Reps from" max={999} value={item.min} onChange={(e) => change(item.id, { min: e.target.value })} />
                  <NumberInput label="Reps to" max={999} value={item.max} onChange={(e) => change(item.id, { max: e.target.value })} />
                  <SelectInput label="Rest" value={item.rest} onChange={(e) => change(item.id, { rest: Number(e.target.value) })}>
                    {[...new Set([...restChoices, item.rest])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{restName(s)}</option>)}
                  </SelectInput>
                </div>
              </Card>
            );
          })}
          <Button onClick={() => setSheet("add")}><Icon name="plus" size={18} />Add exercise</Button>
          <FormError>{error}</FormError>
          <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Save template"}</Button>
          {template && <Button className="!bg-transparent !text-muted" onClick={() => setSheet("delete")}>Delete template</Button>}
        </form>
      </div>

      <ExercisePicker open={sheet === "add"} onClose={() => setSheet(null)} taken={items.map((i) => i.exerciseId)} onPick={(e) => {
        setSheet(null);
        setKnown({ ...known, [e.id]: e });
        edit([...items, { id: crypto.randomUUID(), exerciseId: e.id, sets: "3", min: "8", max: "12", rest: DEFAULT_REST }]);
      }} />
      <Sheet open={sheet === "leave"} onClose={() => setSheet(null)} title="Throw away your changes?" guard={false}>
        <Button variant="primary" onClick={() => setSheet(null)}>Keep editing</Button>
        <Button onClick={() => { setChanged(false); router.push(back); }}>Throw away</Button>
      </Sheet>
      <Sheet open={sheet === "delete"} onClose={() => setSheet(null)} title={`Delete ${template?.name}?`} guard={false}>
        <p className="text-muted">Your past workouts stay in the history.</p>
        <FormError>{removing.error}</FormError>
        <Button variant="primary" onClick={() => setSheet(null)}>Keep it</Button>
        <Button disabled={removing.saving} onClick={() => removing.save(() => deleteTemplate(template!.id), () => {
          setChanged(false); notify({ text: "Template deleted" }); router.push(back);
        })}>{removing.saving ? "Deleting" : "Delete"}</Button>
      </Sheet>
    </Page>
  );
}
