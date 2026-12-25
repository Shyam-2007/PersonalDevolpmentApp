import type { DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";

export type PlanInput = {
  today: DateString;
  /** Minutes after midnight in Los Angeles. */
  nowMinutes: number;
  settings: Pick<Row<"study_settings">, "daily_cap_minutes" | "stop_time">;
  assignments: Row<"assignments">[];
  steps: Row<"assignment_steps">[];
};
/** An assignment whose steps do not fit before it is due. */
export type Misfit = { assignmentId: string; title: string; dueDate: DateString; minutesOver: number };
export type SpreadResult = {
  /** Only the steps whose planned date has to change. */
  changes: { stepId: string; plannedDate: DateString | null }[];
  misfits: Misfit[];
};
export type PlannedStep = { step: Row<"assignment_steps">; assignment: Row<"assignments"> };
export type TodaySummary = {
  /** Today's steps in order, finished ones in place. */
  steps: PlannedStep[];
  minutesLeft: number;
  minutesDone: number;
  minutesPlanned: number;
  next: PlannedStep | null;
  pastStopTime: boolean;
};
export type DayLoad = { date: DateString; minutes: number };
