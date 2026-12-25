import { PageHeader } from "@/components/shell/page-header";
import { Card, EmptyState } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";
import { loadHistory } from "@/features/physique/workout/data";
import { RecordRow, WorkoutRow } from "@/features/physique/workout/history";
import { personalRecords } from "@/features/physique/workout/rules";
import { ShowMore } from "@/features/physique/workout/show-more";
import { ButtonLink } from "@/components/ui/button";

export default async function HistoryPage() {
  const { today, workouts, exercises } = await loadHistory();
  const records = personalRecords(workouts);
  return (
    <Page>
      <PageHeader title="Workout history" back={{ href: "/physique/workout", label: "Back to Workout" }} />
      {!workouts.length && (
        <EmptyState title="No finished workouts yet" text="Finish one and it shows up here, with your personal records.">
          <ButtonLink href="/physique/workout" variant="primary">Go to Workout</ButtonLink>
        </EmptyState>
      )}
      {workouts.length > 0 && (
        <Columns>
          <Column>
            <Card>
              <h2 className="text-head font-semibold">Past workouts</h2>
              <ShowMore label="Show more workouts" items={workouts.map((w) => <WorkoutRow key={w.id} workout={w} today={today} />)} />
            </Card>
          </Column>
          <Column>
            <section id="records" className="flex min-w-0 scroll-mt-4 flex-col gap-3 rounded-card bg-card p-5">
              <h2 className="text-head font-semibold">Personal records</h2>
              <p className="text-small text-muted">Your best set of each exercise, comparing weight and reps together.</p>
              <ShowMore label="Show more records" items={records.map((r) => <RecordRow key={r.exerciseId} record={r} exercises={exercises} today={today} />)} />
            </section>
          </Column>
        </Columns>
      )}
    </Page>
  );
}
