"use client";

import { Card, CardHeader } from "@/components/ui/card";
import { TickRow } from "@/components/ui/tick-row";
import { setStepDone } from "@/lib/plan/actions";

export type StepLine = { id: string; title: string; detail: string; minutes: number; done: boolean };

export function TodaySteps({ steps }: { steps: StepLine[] }) {
  return (
    <Card id="today" className="scroll-mt-4">
      <CardHeader title="Today’s steps" />
      <div>
        {steps.map((s, i) => (
          <TickRow key={s.id} first={i === 0} done={s.done} title={s.title} detail={s.detail} trailing={`${s.minutes} min`}
            onToggle={(done) => setStepDone(s.id, done)} />
        ))}
      </div>
    </Card>
  );
}
