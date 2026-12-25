import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { mediumDate, type DateString } from "@/lib/dates";
import { formatNumber, formatSet, type Exercise, type PersonalRecord, type Workout } from "@/lib/physique/workout/rules";

/** "Fri, Feb 12", with the year when it is another one. */
export const dayName = (date: DateString, today: DateString) =>
  date.slice(0, 4) === today.slice(0, 4) ? mediumDate(date) : `${mediumDate(date)}, ${date.slice(0, 4)}`;

const counted = (n: number, one: string) => `${formatNumber(n)} ${one}${n === 1 ? "" : "s"}`;
export function workoutNumbers(w: Workout) {
  const done = w.sets.filter((s) => s.done);
  return {
    minutes: w.finishedAt ? Math.max(1, Math.round((Date.parse(w.finishedAt) - Date.parse(w.startedAt)) / 60_000)) : 0,
    sets: counted(done.length, "set"), exercises: counted(new Set(done.map((s) => s.exerciseId)).size, "exercise"),
    volume: done.reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0),
  };
}

export function WorkoutRow({ workout, today }: { workout: Workout; today: DateString }) {
  const n = workoutNumbers(workout);
  return (
    <Link href={`/physique/workout/history/${workout.id}`} className="flex min-h-14 items-center justify-between gap-3 border-t border-line py-2">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold break-words">{workout.name}</span>
        <span className="text-small text-muted">{dayName(workout.date, today)}, {n.sets}, {formatNumber(n.minutes)} min</span>
      </span>
      <Icon name="right" size={16} className="text-muted" />
    </Link>
  );
}

export function RecordRow({ record, exercises, today }: { record: PersonalRecord; exercises: Record<string, Exercise>; today: DateString }) {
  return (
    <Link href={`/physique/workout/history/${record.workoutId}`} className="flex min-h-14 items-center justify-between gap-3 border-t border-line py-2">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold break-words">{exercises[record.exerciseId]?.name ?? "Exercise"}</span>
        <span className="text-small text-muted">
          {dayName(record.date, today)}{record.weight ? `, about ${formatNumber(Math.round(record.score))} lbs for 1 rep` : ""}
        </span>
      </span>
      <span className="shrink-0 text-right font-semibold">{formatSet(record)}</span>
    </Link>
  );
}

export function PastWorkout({ workout, exercises, groups }: {
  workout: Workout; exercises: Record<string, Exercise>; groups: { key: string; exerciseId: string; sets: Workout["sets"] }[];
}) {
  return (
    <>
      {groups.map((g) => (
        <Card key={g.key}>
          <h2 className="text-head font-semibold break-words">{exercises[g.exerciseId]?.name ?? "Exercise"}</h2>
          <ol className="flex flex-col gap-1.5">
            {g.sets.map((s, i) => (
              <li key={s.id} className="flex justify-between gap-3"><span className="text-muted">Set {i + 1}</span><span className="font-semibold">{formatSet(s)}</span></li>
            ))}
          </ol>
        </Card>
      ))}
      {workout.notes && <Card><h2 className="text-head font-semibold">Notes</h2><p className="break-words whitespace-pre-wrap text-muted">{workout.notes}</p></Card>}
    </>
  );
}
