import { PastelCard } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { addDays, clock, timeToMinutes } from "@/lib/dates";
import {
  countSteps, dayWord, longMinutes, midSentence, movedAtStopTime, nextAfterToday, stepsOn, summarizeToday, type Misfit, type PlanInput,
} from "@/lib/rules/assignments";
import { DoneButton, TomorrowButton } from "./today-buttons";

const Act = ({ children }: { children: string }) => <p className="text-[28px] leading-[1.15] font-semibold tracking-[-0.01em]">{children}</p>;

/** The large block: what is left today, or why there is nothing to do. */
export function TodayBlock({ plan, misfits, id }: { plan: PlanInput; misfits: Misfit[]; id?: string }) {
  const today = summarizeToday(plan);
  const stop = clock(timeToMinutes(plan.settings.stop_time));
  const moved = movedAtStopTime(plan);
  const open = today.steps.filter(({ step }) => !step.done_at).length;
  const className = "scroll-mt-4";

  if (today.pastStopTime && (moved > 0 || open > 0)) {
    return (
      <PastelCard color="yellow" id={id} className={className}>
        <h2 className="text-head font-semibold">It’s past {stop}</h2>
        <Act>Stop for tonight</Act>
        <p className="text-on-pastel-muted">
          {moved > 0 && `${countSteps(moved)} moved to the days ahead. `}
          {open > 0 && `${countSteps(open)} you put on today ${open === 1 ? "is" : "are"} still open. `}
          {misfits.length ? "Some work does not fit." : "Everything still fits."}
        </p>
      </PastelCard>
    );
  }
  if (today.next) {
    const { step, assignment } = today.next;
    return (
      <PastelCard color="yellow" id={id} className={className}>
        <h2 className="text-head font-semibold">Left today</h2>
        <p className="text-huge font-semibold tracking-[-0.02em]">{longMinutes(today.minutesLeft)}</p>
        <ProgressBar tone="pastel" className="mt-1" label="Classwork done today" value={today.minutesDone} max={today.minutesPlanned} />
        <p className="flex flex-wrap justify-between gap-x-3 text-on-pastel-muted">
          <span>{today.minutesDone} of {today.minutesPlanned} min done</span><span>Finish by {stop}</span>
        </p>
        <div className="mt-2.5 flex items-center gap-3 border-t border-on-pastel/15 pt-3.5">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-small text-on-pastel-muted">Next</span>
            <span className="text-[20px] leading-[1.35] font-semibold break-words">{step.title}</span>
            <span className="text-small break-words text-on-pastel-muted">{assignment.title}, {step.minutes} min</span>
          </div>
          <DoneButton stepId={step.id} title={step.title} />
        </div>
      </PastelCard>
    );
  }
  if (today.steps.length) {
    const tomorrow = stepsOn(plan, addDays(plan.today, 1)).filter(({ step }) => !step.done_at).reduce((sum, { step }) => sum + step.minutes, 0);
    return (
      <PastelCard color="mint" id={id} className={className}>
        <h2 className="text-head font-semibold">Classwork</h2>
        <Act>Done for today</Act>
        <p className="text-on-pastel-muted">{today.minutesDone} minutes finished. {tomorrow ? `Tomorrow has ${tomorrow}.` : "Nothing is planned tomorrow."}</p>
        {tomorrow > 0 && !today.pastStopTime && <TomorrowButton />}
      </PastelCard>
    );
  }
  const next = nextAfterToday(plan);
  return (
    <PastelCard color="yellow" id={id} className={className}>
      <h2 className="text-head font-semibold">Left today</h2>
      <Act>Nothing today</Act>
      <p className="break-words text-on-pastel-muted">
        {next ? `Next step is ${dayWord(next.step.planned_date!, plan.today)}: ${midSentence(next.step.title)}, ${next.step.minutes} min.`
          : misfits.length ? "Some work still needs a day." : "No steps are waiting."}
      </p>
    </PastelCard>
  );
}
