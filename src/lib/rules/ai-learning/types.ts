import type { DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import type { WeekPlan } from "@/lib/time-budget";

export type Concept = Row<"ai_concepts">;
export type Explanation = Row<"ai_explanations">;
export type Project = Row<"ai_projects">;

export type AiInput = {
  today: DateString;
  concepts: Row<"ai_concepts">[];
  explanations: Row<"ai_explanations">[];
  projects: Row<"ai_projects">[];
  week: WeekPlan;
};

/** A concept that came back, or came back and was explained this week. */
export type Returning = { concept: Concept; /** The day of the earlier "Not yet". */ since: DateString; answered: boolean };

export type ConceptWeek = {
  /**
   * This week's own concept: the unfinished one, the one finished this week, or the next on the path.
   * The next one counts as this week's before anything is saved. Its row becomes "active" on the first tick or text.
   */
  concept: Concept | null;
  /** True when that concept already got "Clear" or "Not yet" this week. */
  answered: boolean;
  /** Everything due to come back this week, in path order. */
  returning: Returning[];
  /** Two or more came back, so no new concept starts. */
  blocked: boolean;
};
