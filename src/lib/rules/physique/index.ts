import type { DateString } from "@/lib/dates";
import type { Target } from "./types";
export type * from "./types";

/** The target that applied on a day: the latest one starting on or before it. */
export function targetOn<T extends Pick<Target, "start_date" | "created_at">>(targets: T[], date: DateString): T | null {
  return targets
    .filter((t) => t.start_date <= date)
    .reduce<T | null>((best, t) =>
      !best || t.start_date > best.start_date || (t.start_date === best.start_date && t.created_at > best.created_at) ? t : best, null);
}
// The Check-in builder adds the check-in rules here.
