// The AI learning builder fills this in. Pure calculations only, no database calls.
import type { GoalSummary } from "../types";
import type { AiInput } from "./types";
export type * from "./types";

export function summarizeAi(_input: AiInput): GoalSummary {
  return {
    next: { key: "stub", title: "Open AI", detail: "", minutes: null, buttonLabel: null, href: "/ai", done: false },
    progress: null,
  };
}
