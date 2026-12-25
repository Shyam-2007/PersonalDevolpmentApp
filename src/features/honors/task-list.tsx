"use client";

import { Button } from "@/components/ui/button";
import { useNotice } from "@/components/ui/notice";
import { TickRow } from "@/components/ui/tick-row";
import { isOverdue, ownerLabel, partOf, shortDay, type Task } from "@/lib/rules/honors";
import { setTaskDone } from "./actions";
import { useClub } from "./club";

/**
 * Rows of the one task list. Tapping the box ticks it, tapping the rest opens the form.
 * `show` picks the second line: who does it, or what it is part of. `hideOwner` is the name the list's title already says.
 */
export function TaskList({ tasks, show, hideOwner, leaves = false }: {
  tasks: Task[]; show: "owner" | "part" | "owner-due"; hideOwner?: string; /** True when a ticked row disappears, so the notice offers Undo. */ leaves?: boolean;
}) {
  const { club, open } = useClub();
  const notify = useNotice();

  const toggle = async (task: Task, done: boolean) => {
    const result = await setTaskDone(task.id, done);
    if (result.ok && done && leaves) {
      notify({ text: "Task done.", undo: () => void setTaskDone(task.id, false).then((r) => { if (!r.ok) notify({ text: r.error }); }) });
    }
    return result;
  };
  const detail = (task: Task) => {
    const owner = ownerLabel(task, club.people);
    const late = isOverdue(task, club.today);
    if (show === "owner-due") {
      return [owner, late ? "past its date" : task.due_date && `due ${shortDay(task.due_date, club.today).replace("Today", "today")}`].filter(Boolean).join(", ");
    }
    const first = show === "owner" ? owner
      : [hideOwner !== undefined && owner !== hideOwner && owner, partOf(task, club) ?? "No goal"].filter(Boolean).join(", ");
    return late ? `${first}, past its date` : first;
  };
  return (
    <div>
      {tasks.map((task, i) => (
        <div key={task.id} className="relative">
          <TickRow first={i === 0} done={task.done_at !== null} title={task.title} detail={<span className="break-words">{detail(task)}</span>}
            onToggle={(done) => toggle(task, done)} trailing={show === "owner-due" ? undefined : shortDay(task.due_date, club.today)} />
          {/* Covers the row next to the tick box. */}
          <button type="button" aria-label={`Edit task: ${task.title}`} aria-haspopup="dialog" onClick={() => open({ kind: "task", task })}
            className="absolute inset-y-0 right-0 left-9 rounded-field" />
        </div>
      ))}
    </div>
  );
}

/** Tasks nobody owns: a button to pick someone instead of a tick box. */
export function UnassignedList({ tasks }: { tasks: Task[] }) {
  const { club, open } = useClub();
  return (
    <div>
      {tasks.map((task, i) => (
        <div key={task.id} className={`flex min-h-14 items-center gap-3 py-[9px] ${i ? "border-t border-line" : ""}`}>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-medium break-words">{task.title}</span>
            <span className="text-small break-words text-muted">
              {[partOf(task, club), shortDay(task.due_date, club.today), isOverdue(task, club.today) && "past its date"].filter(Boolean).join(", ")}
            </span>
          </div>
          <Button aria-haspopup="dialog" aria-label={`Assign: ${task.title}`} onClick={() => open({ kind: "task", task })}>Assign</Button>
        </div>
      ))}
    </div>
  );
}
