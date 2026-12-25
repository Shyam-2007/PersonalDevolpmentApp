import type { Food } from "./nutrition";

const split = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** "eggs" also finds "egg", and "potatoes" finds "potato". */
function stem(word: string): string {
  if (word.length < 4 || !word.endsWith("s") || word.endsWith("ss")) return word;
  if (word.endsWith("ies")) return word.slice(0, -3);
  if (word.endsWith("oes")) return word.slice(0, -2);
  return word.slice(0, -1);
}

/** The words to look for, at most eight. They hold only letters and digits, so they are safe in a database pattern. */
export const searchWords = (query: string): string[] => [...new Set(split(query).map(stem))].slice(0, 8);

type Searchable = Pick<Food, "name" | "source" | "owner_id">;

/** How well a food fits. Higher is better, and null means a word is missing. */
export function score(food: Searchable, words: string[]): number | null {
  const name = split(food.name).map(stem);
  // The part before a comma or bracket names the food. The rest describes it.
  const main = split(food.name.split(/[,(/]/)[0]).map(stem);
  let points = 0;
  for (const word of words) {
    if (main.includes(word)) points += 10;
    else if (name.includes(word)) points += 7;
    else if (name.some((n) => n.startsWith(word))) points += 5;
    else if (food.name.toLowerCase().includes(word)) points += 1;
    else return null;
  }
  if (main.length === words.length && main.every((w) => words.includes(w))) points += 6;
  if (name[0]?.startsWith(words[0])) points += 3;
  if (food.owner_id) points += 8;
  else if (food.source === "standard") points += 7;
  return points - Math.min(name.length, 12) * 0.4;
}

/** Foods that hold every word, in any order, with the best matches first. */
export function rankFoods<T extends Searchable>(foods: T[], query: string, limit = 40): T[] {
  const words = searchWords(query);
  if (!words.length) return [];
  return foods
    .flatMap((food) => { const points = score(food, words); return points === null ? [] : [{ food, points }]; })
    .sort((a, b) => b.points - a.points || a.food.name.length - b.food.name.length || a.food.name.localeCompare(b.food.name))
    .slice(0, limit)
    .map((r) => r.food);
}

const filler = new Set(["with", "and", "of", "the", "a", "an", "in", "on", "some", "or"]);
/** Words from a dish name that say what it is. "Bowl of dal with rice" gives bowl, dal, rice. */
export const dishWords = (name: string) => searchWords(split(name).filter((w) => !filler.has(w)).join(" "));

/**
 * Foods for a name the AI gave. `match` is set only when a food holds every word, because half a match,
 * such as "grilled chicken" for "grilled salmon", would log the wrong food without anyone noticing.
 */
export function matchDish<T extends Searchable>(foods: T[], name: string): { match: T | null; others: T[] } {
  const words = dishWords(name);
  const hit = (food: T, word: string) => split(food.name).map(stem).some((n) => n.startsWith(word));
  // Letters inside a word do not count, or "rice" would find "licorice".
  const full = rankFoods(foods.filter((food) => words.every((w) => hit(food, w))), words.join(" "), 5);
  if (full.length) return { match: full[0], others: full.slice(1) };
  const partly = foods.flatMap((food) => {
    const hits = words.filter((w) => hit(food, w));
    return hits.length ? [{ food, hits: hits.length, points: score(food, hits) ?? 0 }] : [];
  }).sort((a, b) => b.hits - a.hits || b.points - a.points || a.food.name.localeCompare(b.food.name));
  return { match: null, others: partly.slice(0, 4).map((p) => p.food) };
}
