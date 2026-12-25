import { addDays, type DateString } from "@/lib/dates";
import { checkInSettings as s } from "./settings";
import type { CheckInInput, CheckInSuggestion, LiftResult, LiftSet, Macros, StuckLift, Target, WeighIn, WeightChange } from "./types";
export type * from "./types";
export { checkInSettings } from "./settings";

/** The target that applied on a day: the latest one starting on or before it. */
export function targetOn<T extends Pick<Target, "start_date" | "created_at">>(targets: T[], date: DateString): T | null {
  return targets
    .filter((t) => t.start_date <= date)
    .reduce<T | null>((best, t) =>
      !best || t.start_date > best.start_date || (t.start_date === best.start_date && t.created_at > best.created_at) ? t : best, null);
}

const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null);
/** Computers store 0.1 + 0.2 as 0.30000000000000004. This keeps "exactly 0.25" exact. */
const exact = (n: number) => Math.round(n * 1e6) / 1e6;
const within = <T extends { date: DateString }>(rows: T[], last: DateString, days: number) =>
  rows.filter((r) => r.date <= last && r.date > addDays(last, -days));

// Weight --------------------------------------------------------------------

/** Average of the 7 days ending on `date`. Null without weigh-ins. */
export const averageWeight = (weights: WeighIn[], date: DateString): number | null =>
  mean(within(weights, date, 7).map((w) => w.weight));

/** The 7-day average on `date` against the one a week earlier. Null when either week has no weigh-ins. */
export function weeklyWeightChange(weights: WeighIn[], date: DateString): WeightChange | null {
  const average = averageWeight(weights, date);
  const previous = averageWeight(weights, addDays(date, -7));
  if (average === null || previous === null) return null;
  return { average, previous, lbs: average - previous, percent: exact(((average - previous) / previous) * 100) };
}

// Food ----------------------------------------------------------------------

/** Days with food logged, and averages that leave out the check-in day itself, because it is unfinished. */
export function foodSummary(foodLogs: CheckInInput["foodLogs"], periodEnd: DateString) {
  const logs = within(foodLogs, periodEnd, s.periodDays);
  const days = new Map<DateString, { kcal: number; protein: number }>();
  for (const l of logs) {
    const day = days.get(l.date) ?? { kcal: 0, protein: 0 };
    days.set(l.date, { kcal: day.kcal + l.kcal, protein: day.protein + l.protein });
  }
  const finished = [...days].filter(([date]) => date !== periodEnd).map(([, day]) => day);
  return { daysLogged: days.size, kcal: mean(finished.map((d) => d.kcal)), protein: mean(finished.map((d) => d.protein)) };
}

/**
 * Moves calories to a new number by changing carbs. Protein stays the same, and fat changes only
 * when carbs would go below zero. Carbs are whole grams, and a half gram rounds toward no change
 * (150 kcal = 37.5 g becomes 37), so adding 150 and removing it again gives the same carbs.
 */
export function moveCalories(from: Macros, calories: number): Macros {
  const grams = (calories - from.calories) / 4;
  const wanted = from.carbs_g + Math.sign(grams) * Math.ceil(Math.abs(grams) - 0.5);
  const fat = wanted < 0 ? Math.max(0, from.fat_g + Math.round((wanted * 4) / 9)) : from.fat_g;
  return { calories, protein_g: from.protein_g, carbs_g: Math.max(0, wanted), fat_g: fat };
}

// Lifts ---------------------------------------------------------------------

type Best = { weight: number; reps: number };
/** weight × (1 + reps ÷ 30). Without added weight only the reps count, as if the weight were 1. */
export const liftScore = ({ weight, reps }: Best) => (weight || 1) * (1 + reps / 30);

function bestSet(sets: Best[]): Best | null {
  return sets.filter((x) => x.reps > 0).reduce<Best | null>((best, x) =>
    // Any added weight beats none.
    !best || (x.weight > 0) > (best.weight > 0) || ((x.weight > 0) === (best.weight > 0) && liftScore(x) > liftScore(best))
      ? { weight: x.weight, reps: x.reps } : best, null);
}

const byExercise = (lifts: LiftSet[]) => {
  const groups = new Map<string, LiftSet[]>();
  for (const l of lifts) groups.set(l.exerciseId, [...(groups.get(l.exerciseId) ?? []), l]);
  return [...groups.values()];
};

/** Best set of each main lift in this 14-day period against the period before. */
export function compareLifts(lifts: LiftSet[], periodEnd: DateString): LiftResult[] {
  return byExercise(within(lifts, periodEnd, s.periodDays * 2)).map((sets) => {
    const best = bestSet(within(sets, periodEnd, s.periodDays));
    const previous = bestSet(within(sets, addDays(periodEnd, -s.periodDays), s.periodDays));
    // With added weight in only one period, the two scores do not measure the same thing.
    const fair = best && previous && (best.weight > 0) === (previous.weight > 0);
    return {
      exerciseId: sets[0].exerciseId, name: sets[0].name, best, previous,
      changePercent: fair ? exact((liftScore(best) / liftScore(previous) - 1) * 100) : null,
    };
  });
}

/** Main lifts whose best result has not been beaten for 3 or more sessions. A day is one session. */
export function stuckLifts(lifts: LiftSet[], periodEnd: DateString): StuckLift[] {
  return byExercise(within(lifts, periodEnd, s.periodDays * 2)).flatMap((sets) => {
    // A lift not done in this period is resting, not stuck.
    if (!within(sets, periodEnd, s.periodDays).length) return [];
    const weighted = sets.some((x) => x.weight > 0);
    const sessions = [...new Set(sets.map((x) => x.date))].sort()
      .map((date) => bestSet(sets.filter((x) => x.date === date && (!weighted || x.weight > 0))))
      .filter((b) => b !== null).map(liftScore).map(exact);
    if (!sessions.length) return [];
    const count = sessions.length - sessions.indexOf(Math.max(...sessions));
    return count >= s.stuckSessions ? [{ name: sets[0].name, muscle: sets[0].muscle ?? "", sessions: count }] : [];
  });
}

/** Average weekly sets per muscle in the period: 1 for a primary muscle, 0.5 for a secondary one. Most first. */
export function weeklySets(sets: { date: DateString; primary: string[]; secondary: string[] }[], periodEnd: DateString) {
  const totals = new Map<string, number>();
  const add = (muscle: string, amount: number) => totals.set(muscle, (totals.get(muscle) ?? 0) + amount);
  for (const set of within(sets, periodEnd, s.periodDays)) {
    set.primary.forEach((m) => add(m, 1));
    set.secondary.forEach((m) => add(m, 0.5));
  }
  return [...totals].map(([muscle, total]) => ({ muscle, sets: total / (s.periodDays / 7) }))
    .sort((a, b) => b.sets - a.sets || a.muscle.localeCompare(b.muscle));
}

// The suggestion ------------------------------------------------------------

const kcal = (n: number) => Math.round(n).toLocaleString("en-US");
const short = (n: number) => String(Math.round(n * 100) / 100);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function weightWords(percent: number) {
  const size = short(Math.abs(percent));
  return size === "0" ? "Weight held steady" : `Weight ${percent < 0 ? "fell" : "rose"} ${size}% a week`;
}

/** The table in section 8 of the plan. The first rule that matches wins. */
export function suggest(input: CheckInInput): CheckInSuggestion {
  const { target, periodEnd, weights } = input;
  const now: Macros = { calories: target.calories, protein_g: target.protein_g, carbs_g: target.carbs_g, fat_g: target.fat_g };
  const keep = (rule: CheckInSuggestion["rule"], reason: string): CheckInSuggestion =>
    ({ rule, ...now, title: `Keep ${kcal(now.calories)} kcal`, reason });
  const move = (rule: 3 | 6, calories: number, reason: string): CheckInSuggestion =>
    ({ rule, ...moveCalories(now, calories), title: `${kcal(now.calories)} to ${kcal(calories)} kcal`, reason });

  // 1. Not enough logged to judge.
  const food = foodSummary(input.foodLogs, periodEnd);
  const lastWeek = within(weights, periodEnd, 7).length;
  const weekBefore = within(weights, addDays(periodEnd, -7), 7).length;
  const gaps = [
    food.daysLogged < s.minFoodDays && `Food was logged on ${food.daysLogged} of ${s.periodDays} days, and ${s.minFoodDays} are needed.`,
    Math.min(lastWeek, weekBefore) < s.minWeighInsPerWeek &&
      `There were ${plural(weekBefore, "weigh-in")} in the first week and ${lastWeek} in the second, and each week needs ${s.minWeighInsPerWeek}.`,
  ].filter((g) => g !== false);
  const change = weeklyWeightChange(weights, periodEnd);
  if (gaps.length || !change) {
    return keep(1, `${gaps.join(" ")} Calories stay the same until there is enough to judge by. Logging a little more often is the one thing to change.`);
  }

  // 2. The body asks for a rest.
  const down = compareLifts(input.lifts, periodEnd).filter((l) => l.changePercent !== null && l.changePercent < -s.liftDropPercent);
  const tired = down.length >= s.liftsDown;
  if (input.pain || tired) {
    const why = [input.pain && "you reported pain", tired && `${down.length} main lifts are down more than ${s.liftDropPercent}%`].filter(Boolean).join(" and ");
    return keep(2, `${why[0].toUpperCase()}${why.slice(1)}. Take a lighter week, with less weight and fewer sets, before changing food.`);
  }

  const eaten = food.kcal === null ? "" : `You averaged ${kcal(food.kcal)} kcal. `;
  const pace = `${eaten}${weightWords(change.percent)}`;
  if (target.phase === "maintenance") {
    return keep(null, `${pace}. You chose "Lean enough", so calories stay at maintenance.`);
  }

  const loss = -change.percent;
  // 3. Too fast.
  if (loss > s.fastestLoss) {
    const reason = `${pace}, faster than the ${s.fastestLoss}% limit.`;
    if (now.calories >= s.maxCalories) {
      return keep(3, `${reason} The rule would add ${s.stepKcal} kcal, but ${kcal(s.maxCalories)} is the most this phase allows, so nothing changes.`);
    }
    const next = Math.min(s.maxCalories, now.calories + s.stepKcal);
    const capped = next - now.calories < s.stepKcal ? ` It adds ${next - now.calories} kcal instead of ${s.stepKcal}, because ${kcal(s.maxCalories)} is the most this phase allows.` : "";
    return move(3, next, reason + capped);
  }
  // 4. On plan.
  if (loss >= s.slowestLoss) return keep(4, `${pace}, inside the planned ${s.slowestLoss} to ${s.fastestLoss}%. Keep everything.`);

  const slow = loss > 0 ? `${pace}, under the ${s.slowestLoss}% target` : pace;
  // Between 5 and 6 only the waist decides, so without two measurements the cautious answer is no change.
  if (input.waist === null || input.previousWaist === null) {
    const missing = input.waist === null ? "there is no waist measurement this time" : "there is no earlier waist measurement to compare with";
    return keep(6, `${slow}, but ${missing}. That makes it impossible to tell slow progress from a recomp that is working, so nothing is removed on a guess.`);
  }
  const waistDown = exact(input.previousWaist - input.waist);
  // 5. Fat down, muscle up.
  if (waistDown >= s.waistDrop) return keep(5, `${slow}, but your waist is down ${short(waistDown)} in. The recomp is working, so keep everything.`);
  // 6. Neither moved.
  const waist = waistDown === 0 ? "your waist held steady" : waistDown < 0 ? `your waist is up ${short(-waistDown)} in` : `your waist is down only ${short(waistDown)} in`;
  if (now.calories <= s.minCalories) {
    return keep(6, `${slow}, and ${waist}. The rule would remove ${s.stepKcal} kcal, but ${kcal(s.minCalories)} is the least this phase allows, so nothing changes.`);
  }
  const next = Math.max(s.minCalories, now.calories - s.stepKcal);
  const capped = now.calories - next < s.stepKcal ? ` It removes ${now.calories - next} kcal instead of ${s.stepKcal}, because ${kcal(s.minCalories)} is the least this phase allows.` : "";
  return move(6, next, `${slow}, and ${waist}.${capped}`);
}
