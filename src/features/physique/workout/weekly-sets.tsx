import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { capital, formatNumber, MAIN_MUSCLES, WEEKLY_GOAL } from "@/lib/physique/workout/rules";

export function MuscleBar({ name, sets }: { name: string; sets: number }) {
  const text = `${formatNumber(sets)} of ${WEEKLY_GOAL.min} to ${WEEKLY_GOAL.max} sets`;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-semibold">{name}</span>
        <span className="text-muted">{text}</span>
      </div>
      <ProgressBar className="!h-2" color="var(--color-mint)" value={sets} max={WEEKLY_GOAL.max} label={`${name}: ${text}`} />
    </div>
  );
}

export function WeeklySets({ totals }: { totals: Record<string, number> }) {
  const others = Object.entries(totals).filter(([m]) => !MAIN_MUSCLES.includes(m)).sort((a, b) => b[1] - a[1]);
  return (
    <Card>
      <div>
        <h2 className="text-head font-semibold">Sets this week</h2>
        <p className="text-small text-muted">Monday to Sunday. A set counts 1 for the main muscle and 0.5 for helpers.</p>
      </div>
      <div className="flex flex-col gap-4 pt-1">
        {MAIN_MUSCLES.map((m) => <MuscleBar key={m} name={capital(m)} sets={totals[m] ?? 0} />)}
      </div>
      {others.length > 0 && (
        <p className="text-small text-muted">Also: {others.map(([m, n]) => `${m} ${formatNumber(n)}`).join(", ")}</p>
      )}
    </Card>
  );
}
