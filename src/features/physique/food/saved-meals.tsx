"use client";

import { useEffect, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/chips";
import { NumberInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useSave } from "@/components/ui/use-save";
import { deleteSavedMeal, listSavedMeals, logSavedMeal, saveMeal } from "./actions";
import { FoodSearch } from "./food-search";
import { meals, portion, portionText, roundGrams, summary, total, whole, type Food, type Meal } from "./nutrition";
import type { SavedMeal } from "./queries";

const foodCount = (n: number) => `${n} ${n === 1 ? "food" : "foods"}`;

/** The list of saved meals. "Log" adds all of a meal's foods in one tap. */
export function SavedMeals({ meal: startMeal, date, onLogged, onEdit }: {
  meal: Meal; date?: string; onLogged: (name: string, meal: Meal, ids: string[]) => void; onEdit: (saved: SavedMeal) => void;
}) {
  const [meal, setMeal] = useState(startMeal);
  const [list, setList] = useState<SavedMeal[] | null>(null);
  const { save, saving, error } = useSave();
  useEffect(() => { save(listSavedMeals, setList); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- load once when opened

  return (
    <div className="flex flex-col gap-3.5">
      <FilterChips label="Log to" layout="fill" value={meal} onChange={setMeal} options={meals} />
      <FormError>{error}</FormError>
      {!list && !error && <div aria-hidden="true" className="h-40 animate-pulse rounded-field bg-input" />}
      {!list && error && <Button onClick={() => save(listSavedMeals, setList)}>Try again</Button>}
      {list?.length === 0 && <p className="text-muted">No saved meals yet. Log a meal first, then open it on the Food page and tap &quot;Save as a meal&quot;.</p>}
      {!!list?.length && (
        <ul>
          {list.map((saved) => (
            <li key={saved.id} className="flex items-center gap-3 border-t border-line first:border-t-0">
              <button type="button" onClick={() => onEdit(saved)} aria-label={`Edit ${saved.name}`} className="min-h-16 min-w-0 flex-1 py-2 text-left">
                <span className="block font-medium break-words">{saved.name}</span>
                <span className="block text-small text-muted">{foodCount(saved.items.length)}, {summary(total(saved.items.map((i) => portion(i.food, i.grams))))}</span>
              </button>
              <Button variant="primary" disabled={saving} aria-label={`Log ${saved.name}`}
                onClick={() => save(() => logSavedMeal({ id: saved.id, meal, date }), (ids) => onLogged(saved.name, meal, ids))}>Log</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Draft = { key: number; food: Food; grams: string };

/** Make a saved meal from logged foods, or edit one: name, portions, and which foods are in it. */
export function SavedMealForm({ id, name: startName, items: startItems, left = 0, onSaved, onDeleted }: {
  id?: string; name: string; items: { food: Food; grams: number }[];
  /** Logged foods that cannot be saved, because they are no longer in the food list. */
  left?: number;
  onSaved: () => void; onDeleted?: () => void;
}) {
  const [name, setName] = useState(startName);
  const [items, setItems] = useState<Draft[]>(() => startItems.map((i, key) => ({ key, food: i.food, grams: String(i.grams) })));
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  const { save, saving, error } = useSave();
  const amount = (item: Draft) => Math.max(0, roundGrams(Number(item.grams) || 0));

  if (picking) return (
    <div className="flex flex-col gap-3.5">
      <Button variant="plain" className="self-start !px-0" onClick={() => setPicking(false)}><Icon name="left" size={18} />Back to the meal</Button>
      <FoodSearch onPick={(food) => {
        setItems((all) => [...all, { key: Math.max(-1, ...all.map((i) => i.key)) + 1, food, grams: String(food.unit_grams) }]);
        setPicking(false);
      }} />
    </div>
  );
  return (
    <form noValidate className="flex flex-col gap-3.5" onSubmit={(e) => {
      e.preventDefault();
      save(() => saveMeal({ id, name, items: items.map((i) => ({ foodId: i.food.id, grams: amount(i) })) }), onSaved);
    }}>
      {left > 0 && <p className="text-muted">{foodCount(left)} from this meal {left === 1 ? "is" : "are"} not in the food list, so {left === 1 ? "it is" : "they are"} left out.</p>}
      <TextInput label="Meal name" value={name} maxLength={100} placeholder="Such as usual breakfast" onChange={(e) => setName(e.target.value)} />
      {items.length > 0 ? (
        <ul>
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-2 border-t border-line py-2 first:border-t-0">
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{item.food.name}</span>
                <span className="block text-small text-muted">{portionText(amount(item), item.food)}, {whole(portion(item.food, amount(item)).kcal)} kcal</span>
              </span>
              <span className="w-24 shrink-0"><NumberInput label="Grams" aria-label={`Grams of ${item.food.name}`} decimals value={item.grams}
                onChange={(e) => setItems((all) => all.map((i) => (i.key === item.key ? { ...i, grams: e.target.value } : i)))} /></span>
              <IconButton label={`Remove ${item.food.name}`} className="mt-5 text-muted" onClick={() => setItems((all) => all.filter((i) => i.key !== item.key))}><Icon name="close" size={18} /></IconButton>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted">No foods in it yet.</p>}
      <p className="font-semibold">Total: {summary(total(items.map((i) => portion(i.food, amount(i)))))}</p>
      <Button onClick={() => setPicking(true)}><Icon name="plus" size={18} />Add a food</Button>
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Save meal"}</Button>
      {id && onDeleted && (asking ? (
        <div role="group" aria-label="Delete this saved meal?" className="flex flex-col gap-3 rounded-field border-2 border-peach p-4">
          <p>Delete this saved meal? Days already logged stay as they are.</p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setAsking(false)}>Keep it</Button>
            <Button variant="primary" className="flex-1" disabled={saving} onClick={() => save(() => deleteSavedMeal(id), onDeleted)}>Delete</Button>
          </div>
        </div>
      ) : <Button variant="plain" onClick={() => setAsking(true)}>Delete saved meal</Button>)}
    </form>
  );
}
