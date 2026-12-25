"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { Tag } from "@/components/ui/tag";
import { searchFoods, type SearchResult } from "./actions";
import { hasUnit, portion, portionText, short, summary, type Food } from "./nutrition";

function FoodRow({ food, onPick }: { food: Food; onPick: (food: Food) => void }) {
  const size = portionText(food.unit_grams, food);
  return (
    <li className="border-t border-line first:border-t-0">
      <button type="button" onClick={() => onPick(food)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{food.name}</span>
          <span className="block text-small text-muted">
            {size}{hasUnit(food) && ` (${short(food.unit_grams, 1)} g)`}, {summary(portion(food, food.unit_grams))}
          </span>
        </span>
        {food.owner_id && <Tag>Yours</Tag>}
        <Icon name="right" size={16} className="text-muted" />
      </button>
    </li>
  );
}

function Group({ title, foods, onPick }: { title: string; foods: Food[]; onPick: (food: Food) => void }) {
  if (!foods.length) return null;
  return (
    <section aria-label={title}>
      <h3 className="pb-1 text-small text-muted">{title}</h3>
      <ul>{foods.map((f) => <FoodRow key={f.id} food={f} onPick={onPick} />)}</ul>
    </section>
  );
}

/** Search box with results. Before typing, it lists recent foods and Shyam's own foods. */
export function FoodSearch({ onPick, onCreate, initial = "" }: {
  onPick: (food: Food, query: string) => void; onCreate?: (name: string) => void; initial?: string;
}) {
  const [query, setQuery] = useState(initial);
  const [found, setFound] = useState<{ query: string; result: SearchResult } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLInputElement>(null);

  async function run(text: string) {
    const turn = ++latest.current;
    const answer = await searchFoods(text).catch(() => ({ ok: false as const, error: "Could not reach the app. Check your connection and try again." }));
    // An older search that answers late is ignored.
    if (turn !== latest.current) return;
    if (answer.ok) setFound({ query: text.trim(), result: answer.data });
    setError(answer.ok ? null : answer.error);
  }
  const start = useRef(() => run(initial));
  useEffect(() => {
    void start.current();
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => { cancelAnimationFrame(frame); clearTimeout(timer.current); };
  }, []);

  function type(text: string) {
    setQuery(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void run(text), 200);
  }

  const words = query.trim();
  const { foods, recent, own } = found?.result ?? { foods: [], recent: [], own: [] };
  const nothing = found && !foods.length && !recent.length && !own.length;
  return (
    <div className="flex flex-col gap-3.5">
      <TextInput ref={input} label="Food name" type="search" enterKeyHint="search" autoComplete="off" placeholder="Such as chicken curry" maxLength={200}
        value={query} onChange={(e) => type(e.target.value)} />
      <FormError>{error}</FormError>
      {error && <Button onClick={() => void run(query)}>Try again</Button>}
      {!found && !error && <div aria-hidden="true" className="h-40 animate-pulse rounded-field bg-input" />}
      {found && !error && (
        <div className="flex flex-col gap-3.5" aria-busy={found.query !== words}>
          <Group title="Best matches first" foods={foods} onPick={(f) => onPick(f, query)} />
          <Group title="Recent" foods={recent} onPick={(f) => onPick(f, query)} />
          <Group title="Your foods" foods={own} onPick={(f) => onPick(f, query)} />
          {nothing && <p role="status" className="text-muted break-words">{found.query ? `Nothing found for "${found.query}". Try fewer words, or add it yourself.` : "Type a food to search 910 foods and your own."}</p>}
        </div>
      )}
      {onCreate && <Button onClick={() => onCreate(words)}><Icon name="plus" size={18} />Create a food</Button>}
    </div>
  );
}
