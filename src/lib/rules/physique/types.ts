import type { DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";

export type Target = Row<"targets">;
export type Macros = Pick<Target, "calories" | "protein_g" | "carbs_g" | "fat_g">;
export type WeighIn = Pick<Row<"body_weights">, "date" | "weight">;
export type LiftSet = {
  exerciseId: string; name: string; date: DateString; weight: number; reps: number;
  /** The main muscle it trains. */
  muscle?: string;
};
export type CheckInInput = {
  /** The last day of the 14-day period, which is the day the check-in is taken. */
  periodEnd: DateString;
  target: Target;
  foodLogs: Pick<Row<"food_logs">, "date" | "kcal" | "protein">[];
  weights: WeighIn[];
  /** Finished sets of the main lifts, from this period and the one before. */
  lifts: LiftSet[];
  pain: boolean;
  /** Inches. Null when there is no measurement to compare. */
  waist: number | null;
  previousWaist: number | null;
};
export type CheckInSuggestion = {
  /** The row of the plan's table that matched. Null in maintenance, where rules 3 to 6 do not apply. */
  rule: 1 | 2 | 3 | 4 | 5 | 6 | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  title: string;
  reason: string;
};
export type WeightChange = {
  /** Averages of the last 7 days and of the 7 days before. */
  average: number; previous: number;
  /** Negative when losing. */
  lbs: number; percent: number;
};
export type LiftResult = {
  exerciseId: string; name: string;
  best: { weight: number; reps: number } | null;
  previous: { weight: number; reps: number } | null;
  /** Null when there is nothing fair to compare with. */
  changePercent: number | null;
};
export type StuckLift = { name: string; muscle: string; sessions: number };
