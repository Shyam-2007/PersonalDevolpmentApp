"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { PastelCard } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/chips";
import { NumberInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { Tag } from "@/components/ui/tag";
import { useSave } from "@/components/ui/use-save";
import { shrinkPhoto } from "@/lib/physique/shrink";
import { addPhotoFoods, identifyPhoto, type PhotoResult } from "./actions";
import { MAX_NOTE, type ProviderName } from "./ai/types";
import { FoodSearch } from "./food-search";
import { mealLabel, meals, portion, portionText, roundGrams, short, total, whole, type Food, type Meal } from "./nutrition";

type Row = { key: number; seen: string; unsure: boolean; food: Food | null; others: Food[]; grams: string };
const oils = [{ value: "0", label: "None" }, { value: "4.5", label: "1 tsp" }, { value: "13.6", label: "1 tbsp" }, { value: "27.2", label: "2 tbsp" }] as const;
type Oil = (typeof oils)[number]["value"];
const gramsOf = (row: Row) => { const n = Number(row.grams); return row.grams.trim() && Number.isFinite(n) && n > 0 ? roundGrams(n) : 0; };

const misses = {
  nothing: "No food was found in that photo. Try a closer photo, or use search.",
  unavailable: "The AI did not answer. Try again, or use search.",
  off: "Food photos are turned off. Search still works.",
};

/** Take a photo, let the AI name the foods, then correct them. The food list supplies the numbers, and nothing is saved before the last button. */
export function PhotoStep({ provider, meal: startMeal, date, onSearch, onLogged }: {
  provider: ProviderName | null; meal: Meal; date?: string; onSearch: () => void; onLogged: (meal: Meal, ids: string[]) => void;
}) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [oilFood, setOilFood] = useState<Food | null>(null);
  const [oil, setOil] = useState<Oil>("0");
  const [meal, setMeal] = useState(startMeal);
  /** The row whose food is being searched for, or "new" for a food the AI missed. */
  const [picking, setPicking] = useState<number | "new" | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const { save, saving, error } = useSave();
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const searchInstead = <Button onClick={onSearch}><Icon name="search" size={18} />Search instead</Button>;

  if (!provider) return (
    <>
      <p className="text-muted">Food photos are turned off. To use them, set FOOD_AI_PROVIDER in the app’s settings to gemini or ollama.</p>
      <Button variant="primary" onClick={onSearch}><Icon name="search" size={18} />Search foods</Button>
    </>
  );

  async function choose(chosen: File | undefined) {
    if (!chosen) return;
    setProblem(null);
    try {
      const blob = await shrinkPhoto(chosen);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setProblem("That file could not be opened as a photo. Try another one.");
    }
  }
  function identify() {
    const form = new FormData();
    form.set("photo", photo!.blob, "food.jpg");
    form.set("note", note);
    setProblem(null);
    save<PhotoResult>(() => identifyPhoto(form), (result) => {
      if (result.status !== "found") return setProblem(misses[result.status]);
      setOilFood(result.oil);
      setRows(result.dishes.map((d) => ({
        key: nextKey.current++, seen: d.name, unsure: d.confidence === "low", food: d.match, others: d.others, grams: String(d.estimatedGrams),
      })));
    });
  }
  const change = (key: number, part: Partial<Row>) => { setProblem(null); setRows((all) => all!.map((r) => (r.key === key ? { ...r, ...part } : r))); };

  if (rows === null) return (
    <>
      <input ref={file} type="file" accept="image/*" aria-label="Food photo" className="sr-only" tabIndex={-1}
        onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      {photo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview that is never uploaded to be served */}
          <img src={photo.url} alt="Your food photo" className="max-h-64 w-full rounded-field object-cover" />
          <TextInput label="Anything the photo does not show? (optional)" placeholder="Such as cooked in ghee" maxLength={MAX_NOTE} value={note} onChange={(e) => setNote(e.target.value)} />
        </>
      ) : <p className="text-muted">Fit the whole plate in the photo. The AI names each food, you check the portions, and the food list supplies the numbers.</p>}
      <p className="flex items-start gap-2 rounded-field bg-input p-3 text-small">
        <Icon name="warning" size={18} className="mt-0.5" />
        <span>{provider === "gemini"
          ? "The photo goes to Google Gemini. On its free tier, Google may use or review food photos. Send food only, with no people in it."
          : "The photo goes to Ollama on your own computer. Send food only."}</span>
      </p>
      <FormError>{problem ?? error}</FormError>
      {photo && <Button variant="primary" disabled={saving} onClick={identify}>{saving ? "Looking at your food" : "Find the foods"}</Button>}
      <Button variant={photo ? "quiet" : "primary"} disabled={saving} onClick={() => file.current?.click()}><Icon name="camera" size={18} />{photo ? "Use another photo" : "Take or choose a photo"}</Button>
      {searchInstead}
    </>
  );

  if (picking !== null) {
    const row = rows.find((r) => r.key === picking);
    return (
      <>
        <Button variant="plain" className="-my-2 self-start !px-0" onClick={() => setPicking(null)}><Icon name="left" size={18} />Back to the photo</Button>
        <FoodSearch initial={row?.seen ?? ""} onPick={(food) => {
          if (row) change(row.key, { food, unsure: false });
          else setRows([...rows, { key: nextKey.current++, seen: food.name, unsure: false, food, others: [], grams: String(roundGrams(food.unit_grams)) }]);
          setPicking(null);
        }} />
      </>
    );
  }

  const oilGrams = Number(oil);
  const known = rows.flatMap((r) => (r.food && gramsOf(r) ? [{ food: r.food, grams: gramsOf(r) }] : []));
  const items = oilFood && oilGrams > 0 ? [...known, { food: oilFood, grams: oilGrams }] : known;
  const sum = total(items.map((i) => portion(i.food, i.grams)));
  const unmatched = rows.filter((r) => !r.food).length;
  function add() {
    if (unmatched) return setProblem(`Pick a food for ${rows!.find((r) => !r.food)!.seen}, or remove it.`);
    if (rows!.some((r) => !gramsOf(r))) return setProblem("Enter a portion above 0 for every food.");
    if (!items.length) return setProblem("Add at least one food.");
    save(() => addPhotoFoods({ items: items.map((i) => ({ foodId: i.food.id, grams: i.grams })), meal, date }), (ids) => onLogged(meal, ids));
  }
  return (
    <>
      <p className="text-muted">Check each food and its grams. The AI only guesses from the photo.</p>
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <li key={r.key} aria-label={r.food?.name ?? r.seen} className="flex flex-col gap-2 rounded-[20px] bg-input p-3.5">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{r.food?.name ?? r.seen}</p>
                <p className="text-small text-muted break-words">
                  {r.food ? `${gramsOf(r) ? `${whole(portion(r.food, gramsOf(r)).kcal)} kcal, ${portionText(gramsOf(r), r.food)}` : "No portion yet"}${r.seen.toLowerCase() === r.food.name.toLowerCase() ? "" : `. AI saw “${r.seen}”`}` : "Not in the food list under this name. Pick the closest one."}
                </p>
              </div>
              {r.unsure && <Tag color="yellow">Not sure</Tag>}
              <button type="button" aria-label={`Remove ${r.seen}`} onClick={() => { setProblem(null); setRows(rows.filter((x) => x !== r)); }} className="-m-2 flex size-11 shrink-0 items-center justify-center text-muted"><Icon name="trash" size={18} /></button>
            </div>
            {!r.food && r.others.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {r.others.map((o) => <Button key={o.id} className="!bg-card !px-3 !text-[14px]" onClick={() => change(r.key, { food: o, unsure: false })}>{o.name}</Button>)}
              </div>
            )}
            <div className="flex items-end gap-2">
              {r.food && <div className="w-28 [&_input]:!bg-card"><NumberInput label="Grams" decimals value={r.grams} onChange={(e) => change(r.key, { grams: e.target.value })} onFocus={(e) => e.target.select()} /></div>}
              <Button className="!min-h-12 flex-1 !bg-card" onClick={() => setPicking(r.key)}>{r.food ? "Change food" : "Search for it"}</Button>
            </div>
          </li>
        ))}
      </ul>
      <Button onClick={() => setPicking("new")}><Icon name="plus" size={18} />Add a food it missed</Button>
      {oilFood && (
        <div className="flex flex-col gap-1.5">
          <p className="text-small text-muted">Cooking oil or ghee the photo cannot show</p>
          <FilterChips label="Cooking oil" layout="fill" value={oil} onChange={setOil} options={oils} />
        </div>
      )}
      <PastelCard color="lilac" aria-label="Nutrition for this photo" className="!p-4">
        <p><span className="text-mid font-bold">{whole(sum.kcal)}</span> <span className="font-medium text-on-pastel-muted">kcal</span></p>
        <p className="text-on-pastel-muted">{short(sum.protein, 1)} g protein, {short(sum.carbs, 1)} g carbs, {short(sum.fat, 1)} g fat</p>
      </PastelCard>
      <FilterChips label="Meal" layout="fill" value={meal} onChange={setMeal} options={meals} />
      <FormError>{problem ?? error}</FormError>
      <Button variant="primary" disabled={saving} onClick={add}>{saving ? "Saving" : `Add to ${mealLabel(meal)}`}</Button>
    </>
  );
}
