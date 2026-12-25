"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { ProgressBar } from "@/components/ui/progress-bar";
import { goalValue, type Goal } from "@/lib/rules/honors";
import { useClub } from "./club";

/** Term goals with their progress. Tapping one opens its form. */
export function GoalList({ rows }: { rows: { goal: Goal; text: string }[] }) {
  const { open } = useClub();
  return (
    <div>
      {rows.map(({ goal, text }, i) => {
        const value = goal.done_at ? null : goalValue(goal);
        return (
          <button key={goal.id} type="button" aria-haspopup="dialog" onClick={() => open({ kind: "goal", goal })}
            className={`flex min-h-14 w-full flex-col justify-center gap-1 py-3 text-left ${i ? "border-t border-line" : ""}`}>
            <span className="flex w-full items-center justify-between gap-3">
              <span className="min-w-0 font-medium break-words">{goal.title}</span>
              <Icon name="right" size={16} className="text-muted" />
            </span>
            <span className="flex w-full items-center gap-3">
              {value !== null && <ProgressBar className="min-w-16 flex-1" value={value} label={goal.title} />}
              <span className="min-w-0 text-small break-words text-muted">{text}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Finished goals, behind one row. */
export function FinishedGoals({ goals }: { goals: { goal: Goal; text: string }[] }) {
  const [open, setOpen] = useState(false);
  if (!goals.length) return null;
  return (
    <div className="border-t border-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center justify-between gap-3 text-left">
        <span className="font-medium">Finished goals</span>
        <span className="flex items-center gap-3 text-small text-muted">{goals.length}<Icon name={open ? "down" : "right"} size={16} /></span>
      </button>
      {open && <GoalList rows={goals} />}
    </div>
  );
}
