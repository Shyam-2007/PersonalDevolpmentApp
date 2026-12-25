import type { DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import type { WeekPlan } from "@/lib/time-budget";

export type PhilosophyInput = {
  today: DateString;
  books: Row<"books">[];
  readingLogs: Row<"reading_logs">[];
  ideaCards: Row<"idea_cards">[];
  responses: Row<"book_responses">[];
  practices: Row<"practices">[];
  pagesPerDay: number;
  week: WeekPlan;
};
