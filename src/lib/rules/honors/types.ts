import type { DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";

export type HonorsInput = {
  today: DateString;
  goals: Row<"club_goals">[];
  people: Row<"club_people">[];
  events: Row<"club_events">[];
  meetings: Row<"club_meetings">[];
  tasks: Row<"club_tasks">[];
  reviews: Row<"club_reviews">[];
};
