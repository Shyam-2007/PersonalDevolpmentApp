"use client";

import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { CardHeader, EmptyState, PastelCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { TickRow } from "@/components/ui/tick-row";
import { clock, duration } from "@/lib/dates";
import { setStepDone } from "@/lib/plan/actions";

export type HomeStep = { id: string; title: string; detail: string; minutes: number; done: boolean };

/** Today's classwork. Ticking a step here ticks it on the Assignments page, because both save the same row. */
export function ClassworkBlock({ steps, minutesLeft, stopMinutes, pastStop, movedOn, ahead, warnings, hasAssignments }: {
  steps: HomeStep[]; minutesLeft: number; stopMinutes: number; pastStop: boolean;
  /** Steps the plan moved to later days because it is past the stop time. */ movedOn: number;
  /** The next step on a later day. */ ahead: string | null;
  warnings: { id: string; text: string }[]; hasAssignments: boolean;
}) {
  if (!hasAssignments) {
    return (
      <EmptyState title="Classwork" text="Check Canvas or add an assignment, and today’s steps show here.">
        <ButtonLink href="/assignments" variant="primary">Open classes</ButtonLink>
      </EmptyState>
    );
  }
  const done = steps.filter((s) => s.done).length;
  const finished = done === steps.length;
  const title = pastStop && movedOn > 0 ? "Stop for today" : steps.length === 0 ? "Nothing today" : finished ? "Done for today" : null;
  const detail = movedOn > 0 ? `It is past ${clock(stopMinutes)}. ${movedOn} ${movedOn === 1 ? "step" : "steps"} moved to later days.`
    : ahead ? `Next: ${ahead}` : "No steps are waiting.";
  return (
    <PastelCard color={title && !warnings.length ? "mint" : "yellow"}>
      <CardHeader title={title ? "Classwork" : "Classwork left today"} href="/assignments" linkLabel="Open classes" />
      {title ? (
        <>
          <p className="text-title font-semibold">{title}</p>
          <p className="text-on-pastel-muted">{detail}</p>
        </>
      ) : (
        <>
          <p className="text-huge font-semibold tracking-[-.02em]">{duration(minutesLeft)}</p>
          <p className="text-on-pastel-muted">{done} of {steps.length} steps done. Finish by {clock(stopMinutes)}.</p>
        </>
      )}
      {warnings.map((w) => (
        <Link key={w.id} href={`/assignments/${w.id}`} className="mt-2 flex min-h-11 items-center gap-3 rounded-field border-2 border-on-pastel px-3 py-2.5 font-medium">
          <Icon name="warning" /><span className="flex-1">{w.text}</span><Icon name="right" size={16} />
        </Link>
      ))}
      {steps.length > 0 && (
        <div className="mt-2">
          {steps.map((s) => (
            <TickRow key={s.id} tone="pastel" done={s.done} title={s.title} detail={s.detail} trailing={`${s.minutes} min`}
              onToggle={(next) => setStepDone(s.id, next)} />
          ))}
        </div>
      )}
    </PastelCard>
  );
}
