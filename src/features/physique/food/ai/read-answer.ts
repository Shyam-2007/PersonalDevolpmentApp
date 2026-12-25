import { MAX_GRAMS, tidy } from "../nutrition";
import type { SeenFood } from "./types";

const MAX_FOODS = 20;

/** Turns the AI's text into a clean list. Throws when it is not the agreed shape, and drops foods that make no sense. */
export function readAnswer(text: string): SeenFood[] {
  const body: unknown = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  const foods = body && typeof body === "object" && "foods" in body ? body.foods : null;
  if (!Array.isArray(foods)) throw new Error("The answer has no list of foods.");
  return foods.slice(0, MAX_FOODS).flatMap((food: unknown): SeenFood[] => {
    if (!food || typeof food !== "object") return [];
    const { name, estimatedGrams, confidence } = food as Record<string, unknown>;
    const clean = typeof name === "string" ? name.replace(/\p{C}/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "";
    if (!clean || typeof estimatedGrams !== "number" || !Number.isFinite(estimatedGrams) || estimatedGrams <= 0) return [];
    return [{
      name: clean, estimatedGrams: Math.max(1, tidy(Math.min(estimatedGrams, MAX_GRAMS), 0)),
      confidence: confidence === "high" || confidence === "medium" ? confidence : "low",
    }];
  });
}
