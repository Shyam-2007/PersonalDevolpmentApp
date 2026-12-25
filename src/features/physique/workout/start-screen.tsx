import Link from "next/link";
import { PhysiqueHeader } from "@/components/shell/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader, EmptyState, PastelCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Column, Columns, Page } from "@/components/ui/page";
import type { DateString } from "@/lib/dates";
import type { StartData } from "@/lib/physique/workout/data";
import { dayName, RecordRow, WorkoutRow } from "./history";
import { LeftoverChanges } from "./leftover";
import { inWeekOf, lastDone, nextTemplate, personalRecords, weeklySets, type Template } from "@/lib/physique/workout/rules";
import { StartWorkoutButton } from "@/components/physique/start-button";
import { WeeklySets } from "./weekly-sets";

const exerciseCount = (t: Template) => `${t.items.length} ${t.items.length === 1 ? "exercise" : "exercises"}`;

function TemplateRow({ template, last, today }: { template: Template; last?: DateString; today: DateString }) {
  return (
    <li className="flex flex-wrap items-center gap-x-2 border-t border-line py-2">
      <Link href={`/physique/workout/templates/${template.id}`} aria-label={`Edit ${template.name}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5">
        <Icon name="edit" size={16} className="text-muted" />
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold break-words">{template.name}</span>
          <span className="text-small text-muted">{exerciseCount(template)}{last ? `, last ${dayName(last, today)}` : ""}</span>
        </span>
      </Link>
      <StartWorkoutButton templateId={template.id} aria-label={`Start ${template.name}`} errorClassName="w-full pt-2" />
    </li>
  );
}

export function StartScreen({ today, templates, workouts, exercises }: StartData) {
  const done = lastDone(workouts);
  const next = nextTemplate(templates, done);
  const thisWeek = workouts.filter((w) => inWeekOf(w.date, today)).length;
  const totals = weeklySets(workouts, exercises, today);
  const records = personalRecords(workouts);
  const own = templates.filter((t) => !t.suggested), suggested = templates.filter((t) => t.suggested);
  const rows = (list: Template[]) => <ul className="flex flex-col">{list.map((t) => <TemplateRow key={t.id} template={t} last={done.get(t.id)?.date} today={today} />)}</ul>;
  const lastTime = next && done.get(next.id)?.date;

  return (
    <Page>
      <PhysiqueHeader title="Workout" subtitle={thisWeek ? `${thisWeek} ${thisWeek === 1 ? "workout" : "workouts"} this week` : "Ready when you are"} />
      <LeftoverChanges />
      <Columns>
        <Column>
          <PastelCard color="mint">
            <p className="font-medium text-on-pastel-muted">{next ? "Next workout" : "New workout"}</p>
            <h2 className="text-mid font-semibold break-words">{next?.name ?? "Empty workout"}</h2>
            <p className="text-on-pastel-muted">
              {next ? `${exerciseCount(next)}${lastTime ? `, last done ${dayName(lastTime, today)}` : ""}` : "Add exercises as you go"}
            </p>
            <StartWorkoutButton variant="onPastel" className="mt-2" templateId={next?.id ?? null}>Start</StartWorkoutButton>
          </PastelCard>
          <Card>
            <CardHeader title="Your templates" />
            {own.length ? rows(own) : <p className="text-muted">Make one with the exercises you do most.</p>}
            <div className="flex gap-2">
              <ButtonLink href="/physique/workout/templates/new" className="flex-1">New template</ButtonLink>
              <StartWorkoutButton templateId={null} className="flex-1" errorClassName="w-full">Empty workout</StartWorkoutButton>
            </div>
          </Card>
          {suggested.length > 0 && <Card><CardHeader title="Suggested templates" />{rows(suggested)}</Card>}
        </Column>
        <Column>
          {Object.keys(totals).length ? <WeeklySets totals={totals} /> : (
            <EmptyState title="Sets this week" text="Nothing logged yet this week. Tick a set in a workout and it counts here, toward 8 to 10 sets for each main muscle.">
              <StartWorkoutButton templateId={next?.id ?? null}>{`Start ${next?.name ?? "an empty workout"}`}</StartWorkoutButton>
            </EmptyState>
          )}
        </Column>
        <Column>
          {workouts.length ? (
            <Card>
              <CardHeader title="History" href="/physique/workout/history" linkLabel="All past workouts" />
              <div className="flex flex-col">{workouts.slice(0, 3).map((w) => <WorkoutRow key={w.id} workout={w} today={today} />)}</div>
            </Card>
          ) : (
            <EmptyState title="History" text="Your finished workouts and personal records show up here after the first one." />
          )}
          {records.length > 0 && (
            <Card>
              <CardHeader title="Personal records" href="/physique/workout/history#records" linkLabel="All personal records" />
              <div className="flex flex-col">{records.slice(0, 3).map((r) => <RecordRow key={r.exerciseId} record={r} exercises={exercises} today={today} />)}</div>
            </Card>
          )}
        </Column>
      </Columns>
    </Page>
  );
}
