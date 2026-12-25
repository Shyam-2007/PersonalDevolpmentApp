import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { monthDayShort } from "@/lib/dates";
import { weightChangeWords } from "@/lib/rules/home";
import { WeightChart, type WeightPoint } from "./weight-chart";

export function WeightCard({ points, weekChange }: { points: WeightPoint[]; weekChange: number | null }) {
  const latest = points.findLast((p) => p.average !== null);
  if (!latest) {
    return (
      <EmptyState title="Weight" text="Weigh in and your trend shows here.">
        <ButtonLink href="/physique?log=weight" variant="primary">Weigh in</ButtonLink>
      </EmptyState>
    );
  }
  const current = points[points.length - 1].average;
  const first = points[0];
  const since = latest.average! - first.average!;
  const parts = [weekChange !== null && `${weightChangeWords(weekChange)} this week`, points.length > 8 && `${weightChangeWords(since)} since ${monthDayShort(first.date)}`].filter(Boolean).join(", ");
  const text = parts ? parts[0].toUpperCase() + parts.slice(1) : "Keep weighing in to see the change.";
  return (
    <Card>
      <CardHeader title="Weight" href="/physique" />
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="text-mid font-semibold">{latest.average!.toFixed(1)} lb</span>
        <span className="text-small text-muted">{current === null ? `7-day average on ${monthDayShort(latest.date)}` : "7-day average"}</span>
      </p>
      <p className="text-muted">{text}</p>
      <div className="mt-3">
        <WeightChart points={points} summary={`7-day average weight from ${monthDayShort(first.date)} to ${monthDayShort(points[points.length - 1].date)}: ${first.average!.toFixed(1)} to ${latest.average!.toFixed(1)} pounds. ${text}.`} />
      </div>
    </Card>
  );
}
