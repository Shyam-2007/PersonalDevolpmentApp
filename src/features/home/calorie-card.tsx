import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { calorieRing, type Macros } from "@/lib/rules/home";

const colors = { carbs: "var(--color-chart-carbs)", protein: "var(--color-chart-protein)", fat: "var(--color-chart-fat)" };
const number = (n: number) => Math.round(n).toLocaleString("en-US");

export function CalorieCard({ eaten, target, everLogged }: {
  eaten: Macros; everLogged: boolean; target: { calories: number; carbs_g: number; protein_g: number; fat_g: number } | null;
}) {
  if (!target || !everLogged) {
    return (
      <EmptyState title="Calories" text="Log your first food and your day shows here.">
        <ButtonLink href="/physique/food?add=1" variant="primary">Add food</ButtonLink>
      </EmptyState>
    );
  }
  const ring = calorieRing(eaten, target.calories);
  const rows = [
    { key: "carbs" as const, name: "Carbs", grams: eaten.carbs, goal: target.carbs_g },
    { key: "protein" as const, name: "Protein", grams: eaten.protein, goal: target.protein_g },
    { key: "fat" as const, name: "Fat", grams: eaten.fat, goal: target.fat_g },
  ];
  const starts = rows.map((_, i) => rows.slice(0, i).reduce((sum, r) => sum + ring.parts[r.key], 0));
  return (
    <Card>
      <CardHeader title="Calories" href="/physique/food" />
      <div className="flex items-center gap-6">
        <div className="flex shrink-0 flex-col items-center">
          <div className="relative size-[136px]">
            <svg viewBox="0 0 136 136" role="img" className="size-full -rotate-90"
              aria-label={`${number(eaten.kcal)} of ${number(target.calories)} calories, ${ring.percent} percent. ${rows.map((r) => `${r.name} ${number(r.grams)} of ${r.goal} grams`).join(", ")}.`}>
              <circle cx="68" cy="68" r="56" fill="none" stroke="var(--color-track)" strokeWidth="24" />
              {rows.map((r, i) => {
                const length = ring.parts[r.key] * 100;
                // A small gap keeps neighboring colors apart.
                const shown = Math.max(0, length - 0.9);
                return shown > 0 && (
                  <circle key={r.key} cx="68" cy="68" r="56" fill="none" stroke={colors[r.key]} strokeWidth="24"
                    pathLength={100} strokeDasharray={`${shown} ${100 - shown}`} strokeDashoffset={-starts[i] * 100} />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[24px] leading-tight font-semibold">{ring.percent}%</span>
              <span className="text-small text-muted">of target</span>
            </div>
          </div>
          <span className="mt-2 text-mid font-semibold">{number(eaten.kcal)}</span>
          <span className="text-small text-muted">of {number(target.calories)} kcal</span>
          {ring.over > 0 && <span className="text-small font-semibold">{number(ring.over)} over</span>}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {rows.map((r) => {
            const left = Math.round(r.goal - r.grams);
            return (
              <div key={r.key} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: colors[r.key] }} aria-hidden="true" />
                  <span className="flex-1">{r.name}</span>
                  <span className="font-semibold whitespace-nowrap">{number(r.grams)} g</span>
                </div>
                <ProgressBar value={r.grams} max={r.goal} color={colors[r.key]} label={r.name} />
                <span className="text-small text-muted">{left >= 0 ? `${number(left)} g to go` : `${number(-left)} g over`}</span>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
