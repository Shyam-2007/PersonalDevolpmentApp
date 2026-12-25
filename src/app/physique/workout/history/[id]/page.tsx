import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { Page } from "@/components/ui/page";
import { loadPastWorkout } from "@/features/physique/workout/data";
import { dayName, PastWorkout, workoutNumbers } from "@/features/physique/workout/history";
import { formatNumber, groupSets } from "@/features/physique/workout/rules";

export default async function PastWorkoutPage({ params }: PageProps<"/physique/workout/history/[id]">) {
  const data = await loadPastWorkout((await params).id);
  if (!data) notFound();
  const { workout, exercises, today } = data;
  const n = workoutNumbers(workout);
  return (
    <Page>
      <PageHeader title={workout.name} back={{ href: "/physique/workout/history", label: "Back to history" }}
        subtitle={`${dayName(workout.date, today)}, ${formatNumber(n.minutes)} min`} />
      <p className="text-muted">{n.sets}, {n.exercises}{n.volume > 0 && `, ${formatNumber(Math.round(n.volume))} lbs lifted in total`}</p>
      <div className="grid items-start gap-3 min-[700px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        <PastWorkout workout={workout} exercises={exercises} groups={groupSets(workout.sets.filter((s) => s.done))} />
      </div>
    </Page>
  );
}
