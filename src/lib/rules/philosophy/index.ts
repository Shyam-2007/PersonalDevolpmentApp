// The Philosophy builder fills this in. Pure calculations only, no database calls.
import type { GoalSummary } from "../types";
import type { PhilosophyInput } from "./types";
export type * from "./types";

export function summarizePhilosophy(_input: PhilosophyInput): GoalSummary {
  return {
    next: { key: "stub", title: "Open Philosophy", detail: "", minutes: null, buttonLabel: null, href: "/philosophy", done: false },
    progress: null,
  };
}
