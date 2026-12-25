import type { DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import type { WeekPlan } from "@/lib/time-budget";

export type AiInput = {
  today: DateString;
  concepts: Row<"ai_concepts">[];
  explanations: Row<"ai_explanations">[];
  projects: Row<"ai_projects">[];
  week: WeekPlan;
};
