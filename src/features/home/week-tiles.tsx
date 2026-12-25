"use client";

import { ButtonLink } from "@/components/ui/button";
import { BarChart } from "@/components/ui/bar-chart";
import { Card, CardHeader } from "@/components/ui/card";
import { weekdayLetter, weekdayName } from "@/lib/dates";

const number = (n: number) => n.toLocaleString("en-US");
const look = "!gap-2 !p-4";

export function PastWeekTile({ days, average, target }: { days: { date: string; kcal: number | null; /** The target that day had. */ target: number }[]; average: number | null; target: number }) {
  const changed = days.some((d) => d.target !== target);
  const any = days.some((d) => d.kcal !== null);
  return (
    <Card className={look}>
      <CardHeader title={<span className="text-body font-normal text-muted">Past 7 days</span>} href="/physique/food" linkLabel="Open food" />
      {any ? (
        <>
          <p className="text-[26px] leading-tight font-semibold">{average === null ? "–" : number(average)}</p>
          <p className="text-small text-muted">{average === null ? "no full day yet" : "calories a day"}</p>
          <BarChart height={118} showValues={false} color="var(--color-peach)" highlight={days[6].date}
            summary={`Calories in the past 7 days. ${average === null ? "" : `Average ${number(average)} a day, without today. `}Target ${number(target)}${changed ? " now, and each day is drawn with the target it had" : ""}.`}
            bars={days.map((d) => ({ key: d.date, label: weekdayLetter(d.date), value: d.kcal, limit: d.target, detail: `${weekdayName(d.date)}, ${d.kcal === null ? "not logged" : `${number(d.kcal)} of ${number(d.target)} kcal`}` }))} />
          <p className="text-small text-muted">{changed ? "Target now" : "Target"} {number(target)}</p>
        </>
      ) : (
        <>
          <p className="flex-1 text-small text-muted">Log food to see your week here.</p>
          <ButtonLink href="/physique/food?add=1">Add food</ButtonLink>
        </>
      )}
    </Card>
  );
}

export function NextWeekTile({ days, limit }: { days: { date: string; minutes: number }[]; limit: number }) {
  const busiest = days.reduce((a, b) => (b.minutes > a.minutes ? b : a));
  return (
    <Card className={look}>
      <CardHeader title={<span className="text-body font-normal text-muted">Next 7 days</span>} href="/assignments" linkLabel="Open classes" />
      {busiest.minutes > 0 ? (
        <>
          <p className="text-[26px] leading-tight font-semibold">{busiest.minutes} min</p>
          <p className="text-small text-muted">classwork {busiest === days[0] ? "today" : `on ${weekdayName(busiest.date)}`}</p>
          <BarChart height={118} showValues={false} color="var(--color-yellow)" limit={limit} highlight={busiest.date}
            summary={`Classwork minutes for the next 7 days. The busiest is ${weekdayName(busiest.date)} with ${busiest.minutes}. Limit ${limit}.`}
            bars={days.map((d) => ({ key: d.date, label: weekdayLetter(d.date), value: d.minutes, detail: `${weekdayName(d.date)}, ${d.minutes} min` }))} />
          <p className="text-small text-muted">Limit {limit} min</p>
        </>
      ) : (
        <>
          <p className="flex-1 text-small text-muted">No classwork is planned.</p>
          <ButtonLink href="/assignments">Open classes</ButtonLink>
        </>
      )}
    </Card>
  );
}
