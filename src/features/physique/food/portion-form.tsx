"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PastelCard } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/chips";
import { NumberInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { countUnit, hasUnit, meals, portionText, roundGrams, short, tidy, whole, type Food, type Meal, type Nutrition } from "./nutrition";

const box = (value: number) => String(tidy(value, 2));

/** Pick how much and which meal, with the nutrition updating while typing. */
export function PortionForm({ name, food, grams: startGrams, meal: startMeal, nutritionFor, submit, saving, error, onSubmit }: {
  name: string;
  /** For its unit. Null when the food was deleted, so only grams are offered. */
  food: Food | null;
  /** The portion to start from. Leave out for one unit. */
  grams?: number;
  /** Leave out to hide the meal choice. */
  meal?: Meal;
  nutritionFor: (grams: number) => Nutrition;
  submit: (meal: Meal) => string;
  saving: boolean; error: string | null;
  onSubmit: (grams: number, meal: Meal) => void;
}) {
  const units = food !== null && hasUnit(food);
  const first = startGrams ?? food?.unit_grams ?? 100;
  const firstMode = units && (startGrams === undefined || !portionText(startGrams, food).endsWith(" g")) ? "unit" : "grams";
  const [mode, setMode] = useState<"unit" | "grams">(firstMode);
  const [grams, setGrams] = useState(first);
  const [text, setText] = useState(box(firstMode === "unit" ? first / food!.unit_grams : first));
  const [meal, setMeal] = useState<Meal>(startMeal ?? "breakfast");
  const [problem, setProblem] = useState<string>();
  const size = mode === "unit" ? food!.unit_grams : 1;

  function type(value: string) {
    setText(value);
    setProblem(undefined);
    const typed = Number(value);
    setGrams(value.trim() && Number.isFinite(typed) && typed > 0 ? roundGrams(typed * size) : 0);
  }
  // Switching keeps the same amount of food and only shows it another way.
  function show(next: "unit" | "grams") {
    setMode(next);
    if (grams > 0) setText(box(next === "unit" ? grams / food!.unit_grams : grams));
  }

  const now = nutritionFor(grams);
  return (
    <form noValidate className="flex flex-col gap-3.5" onSubmit={(e) => {
      e.preventDefault();
      if (grams <= 0) setProblem("Enter a portion above 0.");
      else onSubmit(grams, meal);
    }}>
      <p className="text-head font-semibold break-words">{name}</p>
      <div className="flex items-start gap-2">
        <NumberInput label={mode === "unit" ? `How many (${food!.unit})` : "How many grams"} decimals value={text} error={problem}
          onChange={(e) => type(e.target.value)} onFocus={(e) => e.target.select()} />
        {units && (
          <div className="pt-6">
            <FilterChips label="Measure in" value={mode} onChange={show}
              options={[{ value: "unit", label: "Units" }, { value: "grams", label: "Grams" }]} />
          </div>
        )}
      </div>
      {units && <p className="-mt-1.5 text-small text-muted">{countUnit(1, food.unit)} is {short(food.unit_grams, 1)} g{mode === "unit" && grams > 0 ? `. This is ${short(grams, 1)} g` : ""}.</p>}
      <PastelCard color="peach" aria-label="Nutrition for this portion" className="!p-4">
        <p><span className="text-mid font-bold">{whole(now.kcal)}</span> <span className="font-medium text-on-pastel-muted">kcal</span></p>
        <dl className="grid grid-cols-3 gap-2">
          {([["Protein", now.protein], ["Carbs", now.carbs], ["Fat", now.fat]] as const).map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-small text-on-pastel-muted">{label}</dt>
              <dd className="font-semibold break-words">{short(value, 1)} g</dd>
            </div>
          ))}
        </dl>
      </PastelCard>
      {startMeal && <FilterChips label="Meal" layout="fill" value={meal} onChange={setMeal} options={meals} />}
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : submit(meal)}</Button>
    </form>
  );
}
