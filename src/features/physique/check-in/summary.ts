import { monthDayShort } from "@/lib/dates";
import type { CheckInSuggestion, Target } from "@/lib/rules/physique";
import type { CheckIn, Stats } from "./data";

export const whole = (n: number) => Math.round(n).toLocaleString("en-US");
export const one = (n: number) => String(Math.round(n * 10) / 10);
export const signed = (n: number, digits = 1) => {
  const value = Number(n.toFixed(digits));
  return value > 0 ? `+${value}` : String(value);
};
export const setWords = ({ weight, reps }: { weight: number; reps: number }) => (weight ? `${one(weight)} lbs × ${reps}` : `${reps} reps`);
export const periodWords = (c: Pick<CheckIn, "period_start" | "period_end">) => {
  const [first, last] = [monthDayShort(c.period_start), monthDayShort(c.period_end)];
  return `${first} to ${first.slice(0, 3) === last.slice(0, 3) ? last.slice(4) : last}`;
};
export const waistWords = (waist: number | null, previous: number | null) => {
  if (waist === null || previous === null) return null;
  const change = signed(waist - previous, 2);
  return change === "0" ? "no change" : `${change} in`;
};
export const decisionWords = (decision: CheckIn["decision"]) =>
  decision === "accepted" ? "Accepted" : decision === "rejected" ? "Not taken" : "Not decided";

/** Plain text for a separate Claude chat. It never holds photos or links to them. */
export function summaryText({ checkIn, stats, previousWaist, suggestion, target }: {
  checkIn: CheckIn; stats: Stats; previousWaist: number | null; suggestion: CheckInSuggestion | null; target: Target | null;
}): string {
  const { food, weight, weightChange } = stats;
  const score = (n: number | null) => (n === null ? "not given" : `${n} of 5`);
  const waistChange = waistWords(checkIn.waist_in, previousWaist);
  return [
    `Physique check-in, ${periodWords(checkIn)}, ${checkIn.period_end.slice(0, 4)}`,
    "Goal: body recomp. Stay lean, lose 0.25 to 0.5% of body weight a week.",
    "",
    "From my logs",
    `- Food logged: ${food.daysLogged} of 14 days`,
    food.kcal !== null && food.protein !== null && `- Average eaten: ${whole(food.kcal)} kcal and ${whole(food.protein)} g protein a day`,
    weight !== null && `- 7-day average weight: ${one(weight)} lbs${weightChange ? ` (${signed(weightChange.lbs)} lbs, ${signed(weightChange.percent, 2)}% in a week)` : ""}`,
    `- Workouts logged: ${stats.workouts}`,
    ...stats.lifts.map((l) => `- ${l.name}: best ${setWords(l.best!)}${l.previous ? `, before ${setWords(l.previous)}` : ""}${l.changePercent === null ? "" : ` (${signed(l.changePercent)}%)`}`),
    stats.weeklySets.length > 0 && `- Weekly sets: ${stats.weeklySets.map((m) => `${m.muscle} ${one(m.sets)}`).join(", ")}`,
    ...stats.stuck.map((l) => `- No new best for ${l.sessions} sessions: ${l.name}`),
    "",
    "My answers",
    `- Waist: ${checkIn.waist_in === null ? "not measured" : `${checkIn.waist_in} in${waistChange ? ` (${waistChange})` : ""}`}`,
    `- Energy: ${score(checkIn.energy)}`,
    `- Hunger: ${score(checkIn.hunger)}`,
    `- Sleep: ${score(checkIn.sleep)}`,
    `- Pain: ${checkIn.pain ? "yes" : "no"}`,
    checkIn.notes && `- Notes: ${checkIn.notes}`,
    suggestion && "",
    suggestion && `The app's rule suggested: ${suggestion.title} (${suggestion.protein_g} g protein, ${suggestion.carbs_g} g carbs, ${suggestion.fat_g} g fat)`,
    suggestion && `Why: ${suggestion.reason}`,
    suggestion && `My decision: ${decisionWords(checkIn.decision).toLowerCase()}`,
    target && `My daily targets now: ${whole(target.calories)} kcal, ${target.protein_g} g protein, ${target.carbs_g} g carbs, ${target.fat_g} g fat, ${target.water_oz} oz water`,
  ].filter((line) => typeof line === "string").filter((line, i, all) => line !== "" || all[i - 1] !== "").join("\n");
}
