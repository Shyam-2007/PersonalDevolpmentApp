"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { PhysiqueHeader } from "@/components/shell/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextInput } from "@/components/ui/fields";
import { Icon } from "@/components/ui/icon";
import { Column, Columns, Page } from "@/components/ui/page";
import { addDays, mediumDate, type DateString } from "@/lib/dates";
import { AddSheet, Bookmark, type Step } from "./add-sheet";
import type { ProviderName } from "./ai/types";
import { isDate } from "./day";
import { meals, portionText, summary, total, whole, type Meal } from "./nutrition";
import type { LoggedFood } from "./queries";

/** Keeps a half-typed year, such as 0002, from opening that day. */
const FIRST_DAY = "2020-01-01";
const address = (day: DateString, today: DateString) => (day === today ? "/physique/food" : `/physique/food?date=${day}`);

function MealCard({ meal, label, logs, open, emptyText, onToggle, onAdd, onOpen, onSaveMeal }: {
  meal: Meal; label: string; logs: LoggedFood[]; open: boolean; emptyText: string;
  onToggle: () => void; onAdd: () => void; onOpen: (log: LoggedFood) => void; onSaveMeal: () => void;
}) {
  const heading = (text: string) => (
    <>
      <span className="block text-head font-semibold">{label}</span>
      <span className="block text-[14px] text-muted">{text}</span>
    </>
  );
  return (
    <Card className="!gap-0 !p-3.5" aria-label={label}>
      <div className="flex items-center gap-3">
        <h2 className="min-w-0 flex-1">
          {logs.length ? (
            <button type="button" aria-expanded={open} aria-controls={`${meal}-foods`} onClick={onToggle} className="block min-h-11 w-full text-left">{heading(summary(total(logs)))}</button>
          ) : heading(emptyText)}
        </h2>
        <button type="button" aria-label={`Add to ${label}`} onClick={onAdd} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-input text-peach">
          <Icon name="plus" size={22} strokeWidth={2} />
        </button>
      </div>
      {open && logs.length > 0 && (
        <div id={`${meal}-foods`} className="mt-[11px] border-t border-line pt-[7px]">
          <ul>
            {logs.map((log) => (
              <li key={log.id}>
                <button type="button" onClick={() => onOpen(log)} className="flex min-h-[47px] w-full items-center justify-between gap-4 py-1 text-left">
                  <span className="min-w-0">
                    <span className="block text-body font-medium break-words">{log.food_name}</span>
                    <span className="block text-small text-muted">{portionText(log.grams, log.foods)}</span>
                  </span>
                  <span className="shrink-0 text-body font-medium">{whole(log.kcal)}<span className="sr-only"> kcal</span></span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onSaveMeal} className="-mb-1.5 flex min-h-11 items-center gap-2 text-[14px] text-muted"><Bookmark size={16} />Save as a meal</button>
        </div>
      )}
    </Card>
  );
}

const tiles = [
  { at: "search", title: "Search", color: "bg-peach" }, { at: "photo", title: "Photo", color: "bg-lilac" }, { at: "barcode", title: "Barcode", color: "bg-blue" }, { at: "saved", title: "Saved", color: "bg-mint" },
] as const;

export function FoodScreen({ day, today, logs, target, defaultMeal, foodAi }: {
  day: DateString; today: DateString; logs: LoggedFood[]; target: { calories: number; protein_g: number } | null; defaultMeal: Meal; foodAi: ProviderName | null;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [chosen, setChosen] = useState<Step | null>(null);
  const of = (meal: Meal) => logs.filter((l) => l.meal === meal);
  // The first meal with food starts open, and so does any meal just added to.
  const [open, setOpen] = useState<Meal[]>(() => meals.filter((m) => of(m.value).length).slice(0, 1).map((m) => m.value));
  const isToday = day === today;
  const eaten = total(logs);
  const step: Step | null = chosen ?? (params.get("add") === "1" ? { at: "choices", meal: defaultMeal } : null);

  function close() {
    setChosen(null);
    if (params.has("add")) window.history.replaceState(null, "", address(day, today));
  }
  const show = (meal: Meal) => setOpen((all) => (all.includes(meal) ? all : [...all, meal]));

  const proteinLeft = target ? Math.round(target.protein_g - eaten.protein) : 0;
  const emptyText = (meal: Meal) =>
    meal === "dinner" && isToday && logs.length > 0 && proteinLeft > 0 ? `About ${whole(proteinLeft)} g of protein to go` : "Nothing logged";
  const numbers = `${whole(eaten.kcal)}${target ? ` of ${whole(target.calories)}` : ""} kcal, ${whole(eaten.protein)} g protein`;

  const card = ({ value, label }: (typeof meals)[number]) => (
    <MealCard key={value} meal={value} label={label} logs={of(value)} open={open.includes(value)} emptyText={emptyText(value)}
      onToggle={() => setOpen((all) => (all.includes(value) ? all.filter((m) => m !== value) : [...all, value]))}
      onAdd={() => setChosen({ at: "choices", meal: value })} onOpen={(log) => setChosen({ at: "log", log })}
      onSaveMeal={() => setChosen({ at: "saved-new", meal: value, logs: of(value) })} />
  );
  const arrow = "flex size-11 items-center justify-center rounded-button bg-card";
  return (
    <Page>
      <PhysiqueHeader title="Food" subtitle={numbers} actions={
        <>
          <Link href={address(addDays(day, -1), today)} aria-label="Day before" className={arrow}><Icon name="left" /></Link>
          {!isToday && <Link href={address(addDays(day, 1), today)} aria-label="Day after" className={arrow}><Icon name="right" /></Link>}
        </>
      } />
      {!isToday && (
        <Card className="!flex-row items-end !gap-2 !p-3.5" aria-label="Day shown">
          <TextInput label={`Showing ${mediumDate(day)}`} type="date" defaultValue={day} min={FIRST_DAY} max={today}
            onChange={(e) => { if (isDate(e.target.value) && e.target.value >= FIRST_DAY && e.target.value <= today) router.push(address(e.target.value, today)); }} />
          <ButtonLink href="/physique/food" className="!min-h-12 shrink-0">Today</ButtonLink>
        </Card>
      )}
      <div className="grid grid-cols-4 gap-2.5 lg:gap-4">
        {tiles.map((t) => (
          <button key={t.at} type="button" onClick={() => setChosen({ at: t.at, meal: defaultMeal })}
            className={`flex h-[76px] flex-col items-center justify-center gap-2 rounded-card text-small font-medium text-on-pastel ${t.color}`}>
            {t.at === "saved" ? <Bookmark size={22} /> : <Icon name={t.at === "photo" ? "camera" : t.at} size={22} strokeWidth={2} />}{t.title}
          </button>
        ))}
      </div>
      {logs.length === 0 && (
        <Card>
          <h2 className="text-head font-semibold">{isToday ? "Log your first food today" : "Nothing logged this day"}</h2>
          <p className="text-muted">{isToday ? "Search for what you ate and pick a portion. Calories and protein add up here." : "You can still add food to it."}</p>
          <Button variant="primary" onClick={() => setChosen({ at: "search", meal: defaultMeal })}><Icon name="search" size={18} />Search foods</Button>
        </Card>
      )}
      <Columns>
        <Column>{card(meals[0])}</Column>
        <Column>{card(meals[1])}</Column>
        <Column>{meals.slice(2).map(card)}</Column>
      </Columns>
      {step && <AddSheet foodAi={foodAi} step={step} go={setChosen} onClose={close} onLogged={show} date={isToday ? undefined : day} dayName={isToday ? undefined : mediumDate(day)} />}
    </Page>
  );
}
