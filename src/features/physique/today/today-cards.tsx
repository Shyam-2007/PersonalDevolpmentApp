"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWater, waterLeft } from "@/components/physique/use-water";
import { Button, IconButton } from "@/components/ui/button";
import { Card, PastelCard } from "@/components/ui/card";
import { NumberInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import { mediumDate } from "@/lib/dates";
import { deleteWeight, saveWeight } from "@/lib/physique/actions";

const number = (n: number) => Math.round(n).toLocaleString("en-US");

/** Opens when the address asks for it, also when the page is already on screen. */
function useAsked(asked: boolean): [boolean, (open: boolean) => void] {
  const router = useRouter();
  const [open, setOpen] = useState(asked);
  const [seen, setSeen] = useState(asked);
  if (seen !== asked) { setSeen(asked); if (asked) setOpen(true); }
  return [open, (next) => { setOpen(next); if (!next && asked) router.replace("/physique", { scroll: false }); }];
}

export function CaloriesBlock({ eaten, target }: { eaten: number; target: number }) {
  const left = target - eaten;
  return (
    <PastelCard color="peach">
      <h2 className="text-body font-medium text-on-pastel-muted">{left >= 0 ? "Calories left" : "Calories over"}</h2>
      <p className="text-huge font-semibold tracking-[-.02em]">{number(Math.abs(left))}</p>
      <ProgressBar tone="pastel" value={eaten} max={target} label="Calories eaten" className="mt-1" />
      <p className="mt-1 flex justify-between gap-3 text-[14px] font-medium text-on-pastel-muted">
        <span>{number(eaten)} eaten</span><span>{number(target)} target</span>
      </p>
    </PastelCard>
  );
}

const small = "!gap-2 !px-4 !py-4";
export function ProteinBlock({ grams, target }: { grams: number; target: number }) {
  const left = Math.round(target - grams);
  return (
    <PastelCard color="lilac" className={small}>
      <h2 className="text-[14px] font-medium text-on-pastel-muted">Protein</h2>
      <p className="text-mid font-semibold">{number(grams)} g</p>
      <ProgressBar tone="pastel" value={grams} max={target} label="Protein" className="!h-2.5" />
      <p className="text-[14px] text-on-pastel-muted">{left > 0 ? `${left} g to go` : "Goal reached"}</p>
    </PastelCard>
  );
}

export function WaterBlock({ ounces, target, openForm }: { ounces: number; target: number; openForm: boolean }) {
  const { shown, add } = useWater(ounces);
  const [open, setOpen] = useAsked(openForm);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const log = (oz: number) => { add(oz); setOpen(false); setAmount(""); setError(null); };
  return (
    <PastelCard color="blue" className={small}>
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-medium text-on-pastel-muted">Water</h2>
        <IconButton label="Add 8 oz of water" className="-mt-1.5 -mr-1.5 bg-on-pastel text-blue" onClick={() => add(8)}><Icon name="plus" size={18} /></IconButton>
      </div>
      <button type="button" className="self-start text-left" aria-haspopup="dialog" aria-label={`${number(shown)} oz of water. Add another amount`} onClick={() => setOpen(true)}>
        <span className="block text-mid font-semibold">{number(shown)} oz</span>
        <span className="mt-2 block text-[14px] text-on-pastel-muted">{waterLeft(shown, target)}</span>
      </button>
      <Sheet open={open} onClose={() => { setOpen(false); setError(null); }} title="Water">
        <p className="text-muted">{number(shown)} of {number(target)} oz today</p>
        <div className="grid grid-cols-4 gap-2">
          {[8, 12, 16, 24].map((oz) => <Button key={oz} className="!px-0" onClick={() => log(oz)}>{oz} oz</Button>)}
        </div>
        <form className="flex items-end gap-2" onSubmit={(e) => {
          e.preventDefault();
          const oz = Number(amount);
          if (!(oz > 0 && oz <= 200)) setError("Enter between 1 and 200 ounces.");
          else log(oz);
        }}>
          <NumberInput label="Another amount, oz" decimals value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Button type="submit" variant="primary" className="min-h-12">Add</Button>
        </form>
        <FormError>{error}</FormError>
      </Sheet>
    </PastelCard>
  );
}

export function MacroBlock({ name, grams, target, color }: { name: string; grams: number; target: number; color: string }) {
  return (
    <Card className={small}>
      <h2 className="text-[14px] font-medium text-muted">{name}</h2>
      <p className="text-[22px] leading-tight font-semibold">{number(grams)} g</p>
      <ProgressBar value={grams} max={target} color={color} label={name} className="!h-2" />
      <p className="text-small text-muted">of {target} g</p>
    </Card>
  );
}

export function WeightBlock({ today, latest, openForm }: { today: string; latest: { date: string; weight: number } | null; openForm: boolean }) {
  const [open, setOpen] = useAsked(openForm);
  const done = latest?.date === today;
  return (
    <Card className="!px-4 !py-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-small text-muted">Weight</h2>
          <p className="text-[20px] leading-tight font-semibold">{latest ? `${latest.weight.toFixed(1)} lb` : "Not logged yet"}</p>
          <p className="text-[14px] text-muted">{done ? "Logged today" : latest ? `Last logged ${mediumDate(latest.date)}` : "Weigh in to start your graph"}</p>
        </div>
        <Button variant={done ? "quiet" : "primary"} onClick={() => setOpen(true)}>{done ? "Change" : "Weigh in"}</Button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Weight today">
        <WeightForm start={latest?.weight ?? null} done={done} today={today} onDone={() => setOpen(false)} />
      </Sheet>
    </Card>
  );
}

function WeightForm({ start, done, today, onDone }: { start: number | null; done: boolean; today: string; onDone: () => void }) {
  const [text, setText] = useState(start?.toFixed(1) ?? "");
  const { save, saving, error } = useSave();
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => saveWeight(Number(text)), onDone); }}>
      <NumberInput label="Pounds" decimals value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()}
        hint={start !== null && !done ? "Filled in with your last weight." : undefined} />
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Save weight"}</Button>
      {done && <Button disabled={saving} onClick={() => save(() => deleteWeight(today), onDone)}>Delete today’s weight</Button>}
    </form>
  );
}
