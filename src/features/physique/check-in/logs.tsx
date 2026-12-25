import { Card } from "@/components/ui/card";
import type { CheckInSuggestion } from "@/lib/rules/physique";
import type { Stats } from "./data";
import { one, setWords, signed, waistWords, whole } from "./summary";

function Tile({ title, value, note, color }: { title: string; value: string | null; note: string; color: string }) {
  return (
    <section className="flex min-w-0 flex-col gap-1 rounded-card bg-card px-3.5 py-3.5">
      <h2 className="text-small font-medium text-muted">{title}</h2>
      <p className={`text-[23px] leading-7 font-semibold ${value === null ? "text-muted" : color}`}>{value ?? <><span aria-hidden="true">–</span><span className="sr-only">Nothing yet</span></>}</p>
      <p className="text-small text-muted">{note}</p>
    </section>
  );
}

/** The four numbers at the top. */
export function StatTiles({ stats, waist, previousWaist, asking }: { stats: Stats; waist: number | null; previousWaist: number | null; asking: boolean }) {
  const { weight, weightChange, food, workouts } = stats;
  const shownWaist = asking ? previousWaist : waist;
  return (
    <div className="grid grid-cols-2 gap-3 lg:gap-4">
      <Tile title="Average weight" color="text-peach" value={weight === null ? null : `${one(weight)} lbs`}
        note={weight === null ? "no weigh-ins this week" : weightChange ? `${signed(weightChange.lbs)} lbs in a week` : "nothing to compare yet"} />
      <Tile title="Waist" color="text-yellow" value={shownWaist === null ? null : `${shownWaist} in`}
        note={shownWaist === null ? "not measured" : asking ? "last time" : waistWords(waist, previousWaist) ?? "first measurement"} />
      <Tile title="Protein" color="text-lilac" value={food.protein === null ? null : `${whole(food.protein)} g`}
        note={food.kcal === null ? "no finished day logged" : `a day, ${whole(food.kcal)} kcal`} />
      <Tile title="Workouts" color="text-mint" value={workouts ? String(workouts) : null} note={workouts ? "logged in 14 days" : "none logged"} />
    </div>
  );
}

export function LiftsCard({ stats }: { stats: Stats }) {
  if (!stats.lifts.length && !stats.weeklySets.length) return null;
  return (
    <Card>
      {stats.lifts.length > 0 && (
        <>
          <h2 className="text-head font-semibold">Best main lifts</h2>
          <ul className="flex flex-col">
            {stats.lifts.map((l) => (
              <li key={l.exerciseId} className="flex items-center justify-between gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0">
                <span className="min-w-0 break-words">{l.name}</span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold">{setWords(l.best!)}</span>
                  <span className="block text-small text-muted">
                    {l.changePercent === null ? "nothing to compare yet" : signed(l.changePercent) === "0" ? "no change" : `${signed(l.changePercent)}%`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {stats.weeklySets.length > 0 && (
        <>
          <h2 className="text-head font-semibold">Weekly sets</h2>
          <ul className="grid grid-cols-2 gap-x-5 gap-y-1.5">
            {stats.weeklySets.map((m) => (
              <li key={m.muscle} className="flex justify-between gap-2"><span className="text-muted first-letter:uppercase">{m.muscle}</span><span className="font-semibold">{one(m.sets)}</span></li>
            ))}
          </ul>
          <p className="text-small text-muted">Average a week. The goal is 8 to 10 for main muscles.</p>
        </>
      )}
    </Card>
  );
}

/** Lifts that stopped moving. Left out when a lighter week was suggested, because more sets would work against it. */
export function StuckCard({ stats, suggestion }: { stats: Stats; suggestion: CheckInSuggestion }) {
  if (!stats.stuck.length || suggestion.rule === 2) return null;
  const muscles = [...new Set(stats.stuck.map((l) => l.muscle))];
  return (
    <Card>
      <h2 className="text-head font-semibold">Lifts that are stuck</h2>
      {muscles.map((muscle) => {
        const lifts = stats.stuck.filter((l) => l.muscle === muscle);
        return (
          <p key={muscle}>
            Try 1 to 2 more weekly sets for {muscle || "this muscle"}.{" "}
            <span className="text-muted">{lifts.map((l) => `${l.name}: no new best for ${l.sessions} sessions.`).join(" ")}</span>
          </p>
        );
      })}
    </Card>
  );
}
