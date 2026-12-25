"use client";

import { useState } from "react";
import { BarChart } from "@/components/ui/bar-chart";
import { Card, CardHeader } from "@/components/ui/card";
import { StudySettings } from "./study-settings";
import type { StepLine } from "./today-steps";

export type WeekDay = { date: string; letter: string; name: string; minutes: number; steps: StepLine[] };

/** Planned minutes for the next 7 days. The fullest day is picked at first. */
export function WeekCard({ days, dailyCap, stopTime, className = "" }: { days: WeekDay[]; dailyCap: number; stopTime: string; className?: string }) {
  const fullest = days.reduce((a, b) => (b.minutes > a.minutes ? b : a));
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const day = days.find((d) => d.date === picked) ?? fullest;
  return (
    <Card className={className}>
      <CardHeader title="Next 7 days" />
      <p className="text-muted">{fullest.minutes ? `${fullest.name} is the fullest, ${fullest.minutes} of ${dailyCap} minutes.` : "Nothing is planned yet."}</p>
      <BarChart color="var(--color-yellow)" limit={dailyCap} selected={day.date} onSelect={setPicked}
        bars={days.map((d) => ({ key: d.date, label: d.letter, value: d.minutes, detail: `${d.name}, ${d.minutes} min` }))}
        summary={`Planned minutes a day: ${days.map((d) => `${d.name} ${d.minutes}`).join(", ")}. Limit ${dailyCap}.`} />
      <div className="flex items-center justify-between gap-3">
        <span className="text-small text-muted">Dashed line is your {dailyCap} min limit</span>
        <button type="button" aria-label="Change study settings" aria-haspopup="dialog" onClick={() => setEditing(true)}
          className="-mx-2 min-h-11 px-2 text-small font-semibold">Change</button>
      </div>
      <div aria-live="polite">
        {day.steps.length ? (
          <ul aria-label={`Steps on ${day.name}`}>
            {day.steps.map((s) => (
              <li key={s.id} className="flex min-h-14 items-center gap-3 border-t border-line py-[9px]">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 break-words">
                  <span className={`font-medium ${s.done ? "text-muted line-through" : ""}`}>{s.title}</span>
                  <span className="text-small text-muted">{s.detail}{s.done && <span className="sr-only">, done</span>}</span>
                </div>
                <span className="shrink-0 font-semibold">{s.minutes} min</span>
              </li>
            ))}
          </ul>
        ) : <p className="border-t border-line pt-3 text-muted">Nothing planned for {day.name === "Today" ? "today" : day.name}.</p>}
      </div>
      <StudySettings open={editing} onClose={() => setEditing(false)} dailyCap={dailyCap} stopTime={stopTime} />
    </Card>
  );
}
