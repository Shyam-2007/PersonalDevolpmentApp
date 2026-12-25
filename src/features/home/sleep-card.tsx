"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { clock, duration, weekdayName } from "@/lib/dates";
import type { SleepNight } from "@/lib/rules/home";
import { SleepForm, type NightTimes } from "./sleep-form";

type Goal = { from: number; to: number };

/** Asked in the morning, at the top of Home, until last night is logged. */
export function SleepQuestion({ nights, known }: { nights: NightTimes[]; /** False when no night was ever logged. */ known: boolean }) {
  return (
    <Card>
      <h2 className="text-head font-semibold">How did you sleep?</h2>
      <p className="text-muted">{known ? "These are your last times. Save them, or change them first." : "These times are only a starting point. Change them to yours first."}</p>
      <SleepForm nights={nights.slice(0, 1)} />
    </Card>
  );
}

export function SleepCard({ week, forms, goal, openForm }: {
  week: { nights: SleepNight[]; lastNight: number | null; average: number | null };
  forms: NightTimes[]; goal: Goal | null; openForm: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(openForm);
  // "Log something" can open the form while Home is already on screen.
  const [seen, setSeen] = useState(openForm);
  if (seen !== openForm) { setSeen(openForm); if (openForm) setOpen(true); }
  const [picked, setPicked] = useState<string | null>(null);
  const close = () => { setOpen(false); if (openForm) router.replace("/", { scroll: false }); };
  const night = week.nights.find((n) => n.date === picked);
  const any = week.average !== null;
  return (
    <Card id="sleep">
      <div className="flex items-center justify-between">
        <h2 className="text-head font-semibold">Sleep</h2>
        <IconButton label="Open sleep log" className="-my-3 -mr-3 text-muted" onClick={() => setOpen(true)}><Icon name="right" size={18} /></IconButton>
      </div>
      {any ? (
        <>
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="text-mid font-semibold">{week.lastNight === null ? "–" : duration(week.lastNight)}</span>
            <span className="text-small text-muted">{week.lastNight === null ? "last night is not logged" : "last night"}</span>
          </p>
          <p className="text-muted">
            7-day average {duration(week.average!)}.{goal && ` Shaded area is your goal, ${clock(goal.from)} to ${clock(goal.to)}.`}
          </p>
          <SleepChart nights={week.nights} goal={goal} picked={picked} onPick={setPicked} />
          <p aria-live="polite" className={`text-small text-muted ${night ? "" : "sr-only"}`}>
            {night && (night.minutes === null ? `${weekdayName(night.date)}: not logged` : `${weekdayName(night.date)}: ${clock(night.from)} to ${clock(night.to)}, ${duration(night.minutes)}`)}
          </p>
          {week.lastNight === null && <Button onClick={() => setOpen(true)}>Log last night</Button>}
        </>
      ) : (
        <>
          <p className="text-muted">Log when you fell asleep and woke up, and your week shows here.</p>
          <Button variant="primary" onClick={() => setOpen(true)}>Log last night</Button>
        </>
      )}
      <Sheet open={open} onClose={close} title="Sleep"><SleepForm nights={forms} start={picked ?? undefined} pickDay onDone={close} /></Sheet>
    </Card>
  );
}

function SleepChart({ nights, goal, picked, onPick }: { nights: SleepNight[]; goal: Goal | null; picked: string | null; onPick: (date: string | null) => void }) {
  const logged = nights.filter((n) => n.minutes !== null);
  const start = Math.min(...logged.map((n) => n.from), goal?.from ?? Infinity);
  const end = Math.max(...logged.map((n) => n.to), goal?.to ?? -Infinity);
  const y = (m: number) => ((m - start) / (end - start)) * 100;
  const lines = goal ? [goal.from, (goal.from + goal.to) / 2, goal.to] : [start, (start + end) / 2, end];
  const strong = picked ?? nights[6].date;
  return (
    <figure className="m-0 flex gap-2">
      <figcaption className="sr-only">
        {nights.map((n) => (n.minutes === null ? `${weekdayName(n.date)}, not logged` : `${weekdayName(n.date)}, ${clock(n.from)} to ${clock(n.to)}`)).join(". ")}
      </figcaption>
      <div className="flex-1">
        <div className="relative h-32">
          {goal && <div className="absolute inset-x-0 bg-lilac/12" style={{ top: `${y(goal.from)}%`, height: `${y(goal.to) - y(goal.from)}%` }} />}
          {lines.map((m, i) => <div key={i} className={`absolute inset-x-0 border-t ${goal && i !== 1 ? "border-lilac/50" : "border-track"}`} style={{ top: `${y(m)}%` }} />)}
          <div className="absolute inset-0 flex">
            {nights.map((n) => (
              <button key={n.date} type="button" className="relative h-full flex-1" aria-pressed={picked === n.date}
                aria-label={n.minutes === null ? `${weekdayName(n.date)}, not logged` : `${weekdayName(n.date)}, ${duration(n.minutes)}`}
                onClick={() => onPick(picked === n.date ? null : n.date)}>
                {n.minutes === null
                  ? <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-muted">–</span>
                  : <span className="absolute left-1/2 w-[18px] -translate-x-1/2 rounded-[6px] bg-lilac"
                      style={{ top: `${y(n.from)}%`, height: `${y(n.to) - y(n.from)}%`, opacity: n.date === strong ? 1 : 0.6 }} />}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex text-small" aria-hidden="true">
          {nights.map((n) => <span key={n.date} className={`flex-1 text-center ${n.date === strong ? "font-semibold" : "text-muted"}`}>{n.letter}</span>)}
        </div>
      </div>
      <div className="relative h-32 w-9 text-right text-small text-muted" aria-hidden="true">
        {lines.map((m, i) => <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(m)}%` }}>{clock(m).replace(/ [AP]M/, "")}</span>)}
      </div>
    </figure>
  );
}
