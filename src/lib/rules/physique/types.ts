import type { DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";

export type Target = Row<"targets">;
export type CheckInInput = {
  /** The last day of the 14-day period. */
  periodEnd: DateString;
  target: Target;
  foodLogs: Pick<Row<"food_logs">, "date" | "kcal" | "protein">[];
  weights: Pick<Row<"body_weights">, "date" | "weight">[];
  /** Finished sets of the main lifts, from this period and the one before. */
  lifts: { exerciseId: string; name: string; date: DateString; weight: number; reps: number }[];
  pain: boolean;
  /** Inches. Null when there is no measurement to compare. */
  waist: number | null;
  previousWaist: number | null;
};
export type CheckInSuggestion = {
  rule: 1 | 2 | 3 | 4 | 5 | 6;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  title: string;
  reason: string;
};
