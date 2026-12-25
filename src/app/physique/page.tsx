import type { Metadata } from "next";
import { StartWorkoutButton } from "@/components/physique/start-button";
import { PhysiqueHeader } from "@/components/shell/page-header";
import { ButtonLink } from "@/components/ui/button";
import { PastelCard } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";
import { CaloriesBlock, MacroBlock, ProteinBlock, WaterBlock, WeightBlock } from "@/features/physique/today/today-cards";
import { daysBetween, longDate, mediumDate, monthDay, weekdayName } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { readDayNutrition, readDayWater, readTarget } from "@/lib/physique/day";
import { loadNextWorkout } from "@/lib/physique/workout/data";

export const metadata: Metadata = { title: "Physique" };

export default async function PhysiqueToday({ searchParams }: PageProps<"/physique">) {
  const { db } = await requireUser();
  const [{ log }, { today }] = await Promise.all([searchParams, getNow()]);
  const [eaten, water, target, workout, weights] = await Promise.all([
    readDayNutrition(), readDayWater(), readTarget(today), loadNextWorkout(),
    db.from("body_weights").select("date, weight").lte("date", today).order("date", { ascending: false }).limit(1).then(must),
  ]);
  const last = workout.lastDoneOn;
  const lastText = !last ? "not done yet" : `last done ${last === today ? "today" : daysBetween(last, today) < 7 ? weekdayName(last) : mediumDate(last)}`;
  return (
    <Page>
      <PhysiqueHeader title={weekdayName(today)} subtitle={<span title={longDate(today)}>{monthDay(today)}</span>} />
      <Columns>
        {target && (
          <>
            <Column>
              <CaloriesBlock eaten={eaten.kcal} target={target.calories} />
              {eaten.kcal === 0 && <ButtonLink href="/physique/food?add=1" variant="primary">Add your first food today</ButtonLink>}
            </Column>
            <Column>
              <div className="grid grid-cols-2 gap-3 lg:gap-4">
                <ProteinBlock grams={eaten.protein} target={target.protein_g} />
                <WaterBlock ounces={water} target={target.water_oz} openForm={log === "water"} />
                <MacroBlock name="Carbs" grams={eaten.carbs} target={target.carbs_g} color="var(--color-mint)" />
                <MacroBlock name="Fat" grams={eaten.fat} target={target.fat_g} color="var(--color-yellow)" />
              </div>
            </Column>
          </>
        )}
        <Column>
          <PastelCard color="mint" className="!px-4 !py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <h2 className="text-small text-on-pastel-muted">{workout.activeWorkoutId ? "Workout running" : "Next workout"}</h2>
                <p className="text-[20px] leading-tight font-semibold break-words">{workout.name}</p>
                <p className="text-[14px] text-on-pastel-muted">
                  {workout.templateId ? `${workout.exerciseCount} ${workout.exerciseCount === 1 ? "exercise" : "exercises"}, ${lastText}` : "Add exercises as you go"}
                </p>
              </div>
              {workout.activeWorkoutId
                ? <ButtonLink href="/physique/workout" variant="onPastel">Continue</ButtonLink>
                : <StartWorkoutButton templateId={workout.templateId} variant="onPastel" className="shrink-0" />}
            </div>
          </PastelCard>
          <WeightBlock today={today} latest={weights[0] ?? null} openForm={log === "weight"} />
        </Column>
      </Columns>
    </Page>
  );
}
