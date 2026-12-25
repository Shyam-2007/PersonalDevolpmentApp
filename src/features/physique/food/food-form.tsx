"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/chips";
import { NumberInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { useSave } from "@/components/ui/use-save";
import { deleteFood, saveFood } from "./actions";
import { hasUnit, tidy, type Food, type Nutrition } from "./nutrition";
import type { Product } from "./open-food-facts";

const keys = ["kcal", "protein", "carbs", "fat"] as const;
const labels = { kcal: "Calories", protein: "Protein (g)", carbs: "Carbs (g)", fat: "Fat (g)" };
type Texts = Record<keyof Nutrition, string>;
const number = (text: string) => (text.trim() ? Number(text) : NaN);

/** Create or edit an own food, or check what a barcode found. Labels may give numbers per serving or per 100 g. */
export function FoodForm({ food, product, name: startName = "", onSaved, onDeleted }: {
  food?: Food; product?: Product; name?: string; onSaved: (food: Food) => void; onDeleted?: () => void;
}) {
  const from = food ? { ...food, unitGrams: food.unit_grams } : product;
  const [basis, setBasis] = useState<"serving" | "100">(product || (food && !hasUnit(food)) ? "100" : "serving");
  const [name, setName] = useState(from?.name ?? startName);
  const [unit, setUnit] = useState(from?.unit ?? "serving");
  const [unitGrams, setUnitGrams] = useState(from ? String(from.unitGrams) : "");
  const [texts, setTexts] = useState<Texts>(() => {
    const scale = basis === "serving" && from ? from.unitGrams / 100 : 1;
    const show = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(tidy(value * scale, 2)));
    return { kcal: show(from?.kcal), protein: show(from?.protein), carbs: show(from?.carbs), fat: show(from?.fat) };
  });
  const [touched, setTouched] = useState(false);
  const [asking, setAsking] = useState(false);
  const { save, saving, error } = useSave();
  const grams = number(unitGrams);
  const missing = product && keys.some((k) => product[k] === null);

  // Switching shows the same food the other way, so the numbers change with it.
  function switchTo(next: "serving" | "100") {
    if (next === basis) return;
    setBasis(next);
    if (!(grams > 0)) return;
    const factor = next === "serving" ? grams / 100 : 100 / grams;
    setTexts((t) => {
      const convert = (text: string) => (Number.isFinite(number(text)) ? String(tidy(number(text) * factor, 2)) : text);
      return { kcal: convert(t.kcal), protein: convert(t.protein), carbs: convert(t.carbs), fat: convert(t.fat) };
    });
  }

  function submit() {
    const factor = basis === "serving" ? 100 / grams : 1;
    // Untouched numbers are sent as they were, so saving a new name never shifts them by rounding.
    const value = (key: keyof Nutrition) => (food && !touched ? food[key] : number(texts[key]) * factor);
    save(() => saveFood({
      id: food?.id, name, unit, unitGrams: grams, barcode: food?.barcode ?? product?.barcode ?? null,
      kcal: value("kcal"), protein: value("protein"), carbs: value("carbs"), fat: value("fat"),
    }), onSaved);
  }

  return (
    <form noValidate className="flex flex-col gap-3.5" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {product && (
        <p className="text-muted">
          From Open Food Facts, which anyone can edit. Compare it with the label before saving.
          {missing && " Some numbers were missing, so fill those in."}
        </p>
      )}
      <TextInput label="Name" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
      <div className="flex gap-2">
        <TextInput label="One serving is a" placeholder="cup, slice, bar" value={unit} maxLength={40} onChange={(e) => setUnit(e.target.value)} />
        <NumberInput label="Grams in one" decimals value={unitGrams} onChange={(e) => { setUnitGrams(e.target.value); if (basis === "serving") setTouched(true); }} />
      </div>
      <FilterChips label="Numbers below are for" layout="fill" value={basis} onChange={switchTo}
        options={[{ value: "serving", label: "Per serving" }, { value: "100", label: "Per 100 g" }]} />
      <div className="grid grid-cols-2 gap-2">
        {keys.map((key) => (
          <NumberInput key={key} label={labels[key]} decimals value={texts[key]}
            onChange={(e) => { setTouched(true); setTexts((t) => ({ ...t, [key]: e.target.value })); }} />
        ))}
      </div>
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : food ? "Save food" : "Save and pick a portion"}</Button>
      {food && onDeleted && (asking ? (
        <div role="group" aria-label="Delete this food?" className="flex flex-col gap-3 rounded-field border-2 border-peach p-4">
          <p>Delete this food? It also leaves your saved meals. Days already logged keep their numbers.</p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setAsking(false)}>Keep it</Button>
            <Button variant="primary" className="flex-1" disabled={saving} onClick={() => save(() => deleteFood(food.id), onDeleted)}>Delete</Button>
          </div>
        </div>
      ) : <Button variant="plain" onClick={() => setAsking(true)}>Delete food</Button>)}
    </form>
  );
}
