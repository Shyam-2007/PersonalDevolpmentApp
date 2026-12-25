import { StartWorkoutButton } from "@/components/physique/start-button";
import { PageHeader } from "@/components/shell/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { PastelCard } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";
import { CalorieCard } from "@/features/home/calorie-card";
import { ClassworkBlock } from "@/features/home/classwork-block";
import { GoalsCard } from "@/features/home/goals-card";
import { SleepCard, SleepQuestion } from "@/features/home/sleep-card";
import type { NightTimes } from "@/features/home/sleep-form";
import { WaterTile } from "@/features/home/water-tile";
import { NextWeekTile, PastWeekTile } from "@/features/home/week-tiles";
import { WeightCard } from "@/features/home/weight-card";
import { addDays, dateRange, monthDay, timeToMinutes, weekdayName } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { loadGoalSummaries } from "@/lib/goals";
import { readDayNutrition, readDayWater, readTargets, readWeights } from "@/lib/physique/day";
import { loadNextWorkout } from "@/lib/physique/workout/data";
import { loadPlan } from "@/lib/plan";
import { dayWord, dueWords, findMisfits, minutesPerDay, movedAtStopTime, nextAfterToday, summarizeToday } from "@/lib/rules/assignments";
import { pastWeekCalories, sleepGoalOn, sleepWeek, timeValue, weightSeries } from "@/lib/rules/home";
import { weeklyWeightChange } from "@/lib/rules/physique";
import { signOut } from "./sign-out";

const GRAPH_DAYS = 50;
const NOON = 12 * 60;

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const { db } = await requireUser();
  const [{ log }, { today, minutes }] = await Promise.all([searchParams, getNow()]);
  const [plan, eaten, water, targets, workout, weights, week, anyFood, sleepLogs, sleepGoals, goals] = await Promise.all([
    loadPlan(), readDayNutrition(), readDayWater(), readTargets(dateRange(addDays(today, -6), 7)), loadNextWorkout(), readWeights(today, GRAPH_DAYS + 7),
    db.from("food_logs").select("date, kcal").gte("date", addDays(today, -6)).lte("date", today).then(must),
    db.from("food_logs").select("id").limit(1).then(must),
    db.from("sleep_logs").select("wake_date, asleep_at, awake_at").lte("wake_date", today).order("wake_date", { ascending: false }).limit(30).then(must),
    db.from("sleep_goals").select("*").then(must),
    loadGoalSummaries(),
  ]);

  const target = targets.get(today) ?? null;
  const classwork = summarizeToday(plan);
  const ahead = nextAfterToday(plan);
  const lastSleep = sleepLogs[0];
  const nights: NightTimes[] = dateRange(addDays(today, -13), 14).reverse().map((date) => {
    const own = sleepLogs.find((l) => l.wake_date === date);
    const times = own ?? lastSleep;
    return { date, logged: Boolean(own), asleep: times ? timeValue(times.asleep_at) : "23:00", awake: times ? timeValue(times.awake_at) : "07:00" };
  });
  const goal = sleepGoalOn(sleepGoals, today);
  const bedtime = goal && timeToMinutes(goal.bedtime);
  const wake = goal && timeToMinutes(goal.wake_time);
  const calories = pastWeekCalories(week, today);

  return (
    <Page>
      <PageHeader title={weekdayName(today)} subtitle={monthDay(today)} />
      <Columns>
        <Column>
          {!nights[0].logged && minutes < NOON && <SleepQuestion nights={nights} known={lastSleep !== undefined} />}
          <ClassworkBlock
            hasAssignments={plan.assignments.length > 0}
            steps={classwork.steps.map(({ step, assignment }) => ({
              id: step.id, title: step.title, minutes: step.minutes, done: step.done_at !== null,
              detail: `${assignment.title}, ${dueWords(assignment.due_date, today)}`,
            }))}
            minutesLeft={classwork.minutesLeft} stopMinutes={timeToMinutes(plan.settings.stop_time)}
            pastStop={classwork.pastStopTime} movedOn={movedAtStopTime(plan)}
            ahead={ahead && `${ahead.step.title}, ${dayWord(ahead.step.planned_date!, today)}`}
            warnings={findMisfits(plan).map((m) => ({ id: m.assignmentId, text: `${m.title}: ${m.minutesOver} minutes don’t fit` }))} />
          <CalorieCard eaten={eaten} target={target} everLogged={anyFood.length > 0} />
        </Column>
        <Column>
          <div className="grid grid-cols-2 gap-3 lg:gap-4">
            <WaterTile ounces={water} target={target?.water_oz ?? 100} />
            <PastelCard color="mint" className="!gap-2 !p-4">
              <h2 className="text-body text-on-pastel-muted">{workout.activeWorkoutId ? "Workout running" : "Next workout"}</h2>
              <p className="text-[23px] leading-[1.2] font-semibold break-words">{workout.name}</p>
              <p className="text-small text-on-pastel-muted">{workout.workoutsThisWeek} {workout.workoutsThisWeek === 1 ? "workout" : "workouts"} this week</p>
              {workout.activeWorkoutId
                ? <ButtonLink href="/physique/workout" variant="onPastel" className="mt-auto">Continue</ButtonLink>
                : <StartWorkoutButton templateId={workout.templateId} variant="onPastel" className="mt-auto" />}
            </PastelCard>
          </div>
          <WeightCard points={weightSeries(weights, today, GRAPH_DAYS)} weekChange={weeklyWeightChange(weights, today)?.lbs ?? null} />
          <SleepCard week={sleepWeek(sleepLogs, today)} forms={nights} openForm={log === "sleep"}
            goal={bedtime !== null && wake !== null ? { from: bedtime > wake ? bedtime - 1440 : bedtime, to: wake } : null} />
        </Column>
        <Column>
          <div className="grid grid-cols-2 gap-3 lg:gap-4">
            <PastWeekTile days={calories.days.map((d) => ({ ...d, target: targets.get(d.date)?.calories ?? target?.calories ?? 0 }))} average={calories.average} target={target?.calories ?? 0} />
            <NextWeekTile days={minutesPerDay(plan)} limit={plan.settings.daily_cap_minutes} />
          </div>
          <GoalsCard summaries={goals} />
          <form action={signOut} className="flex justify-center gap-2">
            {/* A plain link, because this address is a file and not a page. */}
            <a href="/export" download className="inline-flex min-h-11 items-center px-3 text-small font-medium text-muted">Download my data</a>
            <Button type="submit" variant="plain" className="!text-small !font-medium !text-muted">Sign out</Button>
          </form>
        </Column>
      </Columns>
    </Page>
  );
}
