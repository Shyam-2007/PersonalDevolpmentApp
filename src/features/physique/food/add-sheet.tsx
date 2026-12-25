"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import type { ProviderName } from "./ai/types";
import { addFood, changeLog, removeLogs, restoreLogs } from "./actions";
import { BarcodeStep } from "./barcode-step";
import { FoodForm } from "./food-form";
import { FoodSearch } from "./food-search";
import { mealLabel, portion, relog, whole, type Food, type Meal } from "./nutrition";
import { PhotoStep } from "./photo-step";
import type { Product } from "./open-food-facts";
import { PortionForm } from "./portion-form";
import type { LoggedFood, SavedMeal } from "./queries";
import { SavedMealForm, SavedMeals } from "./saved-meals";

/** What the sheet is showing. `meal` is the one picked at first. */
export type Step =
  | { at: "choices" | "search" | "photo" | "barcode" | "saved"; meal: Meal }
  | { at: "portion"; meal: Meal; food: Food; barcode?: boolean }
  | { at: "food"; meal: Meal; food?: Food; product?: Product; name?: string }
  | { at: "saved-edit"; meal: Meal; saved: SavedMeal }
  | { at: "saved-new"; meal: Meal; logs: LoggedFood[] }
  | { at: "log"; log: LoggedFood };

const choices: { at: "search" | "photo" | "barcode" | "saved"; title: string; text: string; icon: IconName | null; color: string }[] = [
  { at: "search", title: "Search", text: "The food list and your own foods", icon: "search", color: "bg-peach" },
  { at: "photo", title: "Photo", text: "AI names the foods, you check them", icon: "camera", color: "bg-lilac" },
  { at: "barcode", title: "Barcode", text: "Scan a package or type its number", icon: "barcode", color: "bg-blue" },
  { at: "saved", title: "Saved meals", text: "Log a whole meal in one tap", icon: null, color: "bg-mint" },
];

/** Bookmark drawn in the same line style as the shared icons, which do not have one. */
export function Bookmark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M6 4h12v16l-6-4-6 4z" />
    </svg>
  );
}

const Back = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <Button variant="plain" className="-my-2 self-start !px-0" onClick={onClick}><Icon name="left" size={18} />{children}</Button>
);

/** Every form for adding and changing food. One sheet that moves from step to step. */
export function AddSheet({ step, go, onClose, onLogged, date, dayName, foodAi }: {
  step: Step; go: (step: Step) => void; onClose: () => void;
  /** Called after food is added, so the page can open that meal. */
  onLogged: (meal: Meal) => void;
  /** The past day being viewed. Leave out for today, so the server decides which day that is. */
  date?: string; dayName?: string;
  /** The AI that reads food photos, or null when that is off. */
  foodAi: ProviderName | null;
}) {
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string | null>(null);

  const undoable = (text: string, undo: () => Promise<{ ok: boolean }>) => notify({
    text, undo: () => void undo().then((r) => r.ok, () => false).then((ok) => { if (!ok) notify({ text: "Undo did not work. Check your connection." }); }),
  });

  const content = (): { title: string; guard?: boolean; body: ReactNode } => {
    switch (step.at) {
      case "choices": return { title: "Add food", guard: false, body: (
        <div className="flex flex-col gap-2.5">
          {choices.map((c) => (
            <button key={c.at} type="button" onClick={() => go({ at: c.at, meal: step.meal })}
              className="flex min-h-[72px] items-center gap-3.5 rounded-[20px] bg-input px-4 py-3 text-left">
              <span className={`flex size-11 shrink-0 items-center justify-center rounded-button text-on-pastel ${c.color}`}>
                {c.icon ? <Icon name={c.icon} size={22} strokeWidth={2} /> : <Bookmark size={22} />}
              </span>
              <span><span className="block font-semibold">{c.title}</span><span className="block text-small text-muted">{c.text}</span></span>
            </button>
          ))}
        </div>
      ) };
      case "search": return { title: "Search foods", guard: false, body: (
        <>
          {added && (
            <div className="flex items-center justify-between gap-3 rounded-field bg-mint py-1 pr-1 pl-3.5 text-on-pastel">
              <p role="status" className="min-w-0 py-2 break-words">{added}</p>
              <Button variant="plain" className="!text-on-pastel" onClick={onClose}>Done</Button>
            </div>
          )}
          <FoodSearch initial={query} onPick={(food, text) => { setQuery(text); go({ at: "portion", meal: step.meal, food }); }}
            onCreate={(name) => { setQuery(name); go({ at: "food", meal: step.meal, name }); }} />
        </>
      ) };
      case "portion": return { title: "Portion", body: (
        <>
          <div className="flex items-center justify-between gap-3">
            <Back onClick={() => go({ at: step.barcode ? "barcode" : "search", meal: step.meal })}>{step.barcode ? "Back to barcode" : "Back to search"}</Back>
            {step.food.owner_id && <Button variant="plain" className="-my-2 !px-0" onClick={() => go({ at: "food", meal: step.meal, food: step.food })}><Icon name="edit" size={18} />Edit food</Button>}
          </div>
          <PortionForm name={step.food.name} food={step.food} meal={step.meal} nutritionFor={(grams) => portion(step.food, grams)}
            submit={(meal) => `Add to ${mealLabel(meal)}`} saving={saving} error={error}
            onSubmit={(grams, meal) => save(() => addFood({ foodId: step.food.id, grams, meal, date, barcode: step.barcode }), (log) => {
              onLogged(meal);
              if (step.barcode) {
                onClose();
                undoable(`Added to ${mealLabel(meal)}`, () => removeLogs([log.id]));
              } else {
                // Back to an empty search, so a meal of several foods goes quickly.
                setQuery("");
                setAdded(`Added ${log.food_name}, ${whole(log.kcal)} kcal, to ${mealLabel(meal)}`);
                go({ at: "search", meal });
              }
            })} />
        </>
      ) };
      case "food": return { title: step.food ? "Edit food" : step.product ? "Check the numbers" : "New food", body: (
        <FoodForm food={step.food} product={step.product} name={step.name}
          onSaved={(food) => go({ at: "portion", meal: step.meal, food, barcode: !!step.product })}
          onDeleted={() => go({ at: "search", meal: step.meal })} />
      ) };
      case "photo": return { title: "Food photo", body: (
        <PhotoStep provider={foodAi} meal={step.meal} date={date} onSearch={() => go({ at: "search", meal: step.meal })}
          onLogged={(meal, ids) => {
            onLogged(meal);
            onClose();
            undoable(`Added ${ids.length} ${ids.length === 1 ? "food" : "foods"} to ${mealLabel(meal)}`, () => removeLogs(ids));
          }} />
      ) };
      case "barcode": return { title: "Scan a barcode", guard: false, body: (
        <BarcodeStep onCreate={() => go({ at: "food", meal: step.meal })}
          onFound={(r) => go(r.status === "own" ? { at: "portion", meal: step.meal, food: r.food, barcode: true } : { at: "food", meal: step.meal, product: r.product })} />
      ) };
      case "saved": return { title: "Saved meals", guard: false, body: (
        <SavedMeals meal={step.meal} date={date} onEdit={(saved) => go({ at: "saved-edit", meal: step.meal, saved })}
          onLogged={(name, meal, ids) => {
            onLogged(meal);
            onClose();
            undoable(`Added ${name} to ${mealLabel(meal)}`, () => removeLogs(ids));
          }} />
      ) };
      case "saved-edit": return { title: "Edit saved meal", body: (
        <SavedMealForm id={step.saved.id} name={step.saved.name} items={step.saved.items}
          onSaved={() => go({ at: "saved", meal: step.meal })} onDeleted={() => go({ at: "saved", meal: step.meal })} />
      ) };
      case "saved-new": {
        const items = step.logs.flatMap((l) => (l.foods ? [{ food: l.foods, grams: l.grams }] : []));
        return { title: "Save as a meal", body: (
          <SavedMealForm name="" items={items} left={step.logs.length - items.length}
            onSaved={() => { onClose(); notify({ text: "Meal saved. Find it under Saved." }); }} />
        ) };
      }
      case "log": {
        const { log } = step;
        return { title: "Change portion", body: (
          <>
            <PortionForm name={log.food_name} food={log.foods} grams={log.grams} meal={log.meal} nutritionFor={(grams) => relog(log, log.foods, grams)}
              submit={() => "Save"} saving={saving} error={error}
              onSubmit={(grams, meal) => save(() => changeLog({ id: log.id, grams, meal }), () => { onLogged(meal); onClose(); })} />
            <Button variant="plain" disabled={saving} onClick={() => save(() => removeLogs([log.id]), (rows) => {
              onClose();
              undoable("Food deleted", () => restoreLogs(rows));
            })}><Icon name="trash" size={18} />Delete</Button>
          </>
        ) };
      }
    }
  };
  const { title, guard, body } = content();
  return (
    <Sheet key={step.at} open onClose={onClose} title={title} guard={guard}>
      {dayName && step.at !== "log" && <p className="-mt-2 text-muted">For {dayName}</p>}
      {body}
    </Sheet>
  );
}
