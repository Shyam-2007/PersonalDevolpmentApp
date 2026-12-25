// The Honors Club builder fills this in. Pure calculations only, no database calls.
import type { GoalSummary } from "../types";
import type { HonorsInput } from "./types";
export type * from "./types";

export function summarizeHonors(_input: HonorsInput): GoalSummary {
  return {
    next: { key: "stub", title: "Open Honors Club", detail: "", minutes: null, buttonLabel: null, href: "/honors", done: false },
    progress: null,
  };
}
