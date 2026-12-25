import Link from "next/link";
import { notFound } from "next/navigation";
import { PhysiqueHeader } from "@/components/shell/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PastelCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Column, Columns, Page } from "@/components/ui/page";
import { Tag } from "@/components/ui/tag";
import { daysBetween, mediumDate } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { AnswersCard, QuestionsCard } from "./answers";
import { loadPeriod, loadPhotos, loadPreviousWaist, loadTarget, periodStart, savedSuggestion, standing, suggestFor, type CheckIn } from "./data";
import { LiftsCard, StatTiles, StuckCard } from "./logs";
import { PastHeader } from "./past-header";
import { Photos } from "./photos";
import { CopyButton, SuggestionCard } from "./suggestion";
import { decisionWords, periodWords, summaryText } from "./summary";
import { TargetsCard } from "./targets";

const Disclaimer = () => <p className="text-small text-muted">General guidance for a healthy adult, not medical advice.</p>;
const inDays = (n: number) => (n === 1 ? "Tomorrow" : `In ${n} days`);

function DecisionTag({ checkIn }: { checkIn: CheckIn }) {
  return <Tag color={checkIn.decision === "accepted" ? "mint" : "plain"}>{decisionWords(checkIn.decision)}</Tag>;
}

function PastList({ checkIns }: { checkIns: CheckIn[] }) {
  if (!checkIns.length) return null;
  return (
    <Card>
      <h2 className="text-head font-semibold">Past check-ins</h2>
      <ul className="flex flex-col">
        {checkIns.map((c) => (
          <li key={c.id} className="border-t border-line first:border-t-0">
            <Link href={`/physique/check-in/${c.id}`} className="flex min-h-14 items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{periodWords(c)}</span>
                <span className="block text-small text-muted">{savedSuggestion(c)?.title ?? "Questions not answered"}</span>
              </span>
              <DecisionTag checkIn={c} />
              <Icon name="right" size={16} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export async function CheckInScreen() {
  const { db } = await requireUser();
  const { today } = await getNow();
  const [checkIns, target] = await Promise.all([
    db.from("check_ins").select("*").order("period_end", { ascending: false }).then(must), loadTarget(db, today)]);
  const { open, latest, due, mode } = standing(checkIns, today);
  const shown = mode === "wait" ? latest : open;
  const asking = mode === "answer";
  const period = { period_start: periodStart(today), period_end: today, ...(asking ? {} : { period_start: shown!.period_start, period_end: shown!.period_end }) };
  const [logs, previousWaist, photos] = await Promise.all([
    loadPeriod(db, period.period_end), loadPreviousWaist(db, period.period_end), shown ? loadPhotos(db, shown.id) : []]);
  const { stats } = logs;
  // Until it is decided, a suggestion follows the logs and targets as they are now.
  const suggestion = mode === "decide" ? suggestFor(logs, shown!, previousWaist, target) : shown && savedSuggestion(shown);
  // Without a lifts card, the targets fill the third column on a laptop.
  const hasTraining = stats.lifts.length + stats.weeklySets.length > 0;
  const late = due ? daysBetween(due, today) : 0;
  const dueText = !due ? "Your first check-in. It sets a starting point for the next one." : late > 0 ? `This check-in was due ${mediumDate(due)}.` : "Your check-in is due today.";

  return (
    <Page>
      <PhysiqueHeader title="Check-in" subtitle={`${periodWords(period)}, ${stats.food.daysLogged} of 14 days logged`} />
      <Columns>
        <Column>
          <StatTiles stats={stats} waist={shown?.waist_in ?? null} previousWaist={previousWaist} asking={asking} />
          <Photos checkInId={shown?.id ?? null} photos={photos} />
        </Column>
        <Column>
          {asking && !stats.hasLogs && (
            <EmptyState title="Nothing logged yet" text="A check-in reads your weight, food and workouts. Log today's weight first. You can already save a starting waist and photos here.">
              <div className="flex gap-2">
                <ButtonLink href="/physique?log=weight" variant="primary" className="flex-1">Log weight</ButtonLink>
                <ButtonLink href="/physique/food?add=1" className="flex-1">Add food</ButtonLink>
              </div>
            </EmptyState>
          )}
          {asking && <QuestionsCard checkIn={open} due={dueText} />}
          {mode === "decide" && <SuggestionCard id={shown!.id} suggestion={suggestion!} target={target} />}
          {mode === "wait" && (
            <PastelCard color="mint" className="!gap-3 !p-4">
              <h2 className="text-[14px] font-semibold text-on-pastel-muted">Next check-in</h2>
              <p className="text-[26px] leading-8 font-semibold">{mediumDate(due!)}</p>
              <p className="leading-[21px] text-on-pastel-muted">{inDays(-late)}. Until then, just keep logging.</p>
              <p className="leading-[21px] font-medium">Last suggestion: {suggestion!.title}. {decisionWords(latest!.decision)}.</p>
            </PastelCard>
          )}
          {!asking && (
            <>
              <CopyButton text={summaryText({ checkIn: shown!, stats, previousWaist, suggestion, target })} />
              <StuckCard stats={stats} suggestion={suggestion!} />
              <AnswersCard checkIn={shown!} editable={mode === "decide"} />
            </>
          )}
          {hasTraining && <TargetsCard target={target} />}
        </Column>
        <Column className="min-[700px]:max-lg:col-span-2">
          {hasTraining ? <LiftsCard stats={stats} /> : <TargetsCard target={target} />}
          <PastList checkIns={checkIns.filter((c) => c.id !== shown?.id)} />
          <Disclaimer />
        </Column>
      </Columns>
    </Page>
  );
}

export async function PastCheckInScreen({ id }: { id: string }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { db } = await requireUser();
  const checkIn = await db.from("check_ins").select("*").eq("id", id).maybeSingle().then(check);
  if (!checkIn) notFound();
  const [{ stats }, previousWaist, photos] = await Promise.all([
    loadPeriod(db, checkIn.period_end), loadPreviousWaist(db, checkIn.period_end), loadPhotos(db, checkIn.id)]);
  const suggestion = savedSuggestion(checkIn);
  return (
    <Page>
      <PastHeader subtitle={`${periodWords(checkIn)}, ${stats.food.daysLogged} of 14 days logged`} />
      <Columns>
        <Column>
          <StatTiles stats={stats} waist={checkIn.waist_in} previousWaist={previousWaist} asking={false} />
          <Photos checkInId={checkIn.id} photos={photos} />
        </Column>
        <Column>
          {suggestion && (
            <Card>
              <div className="flex items-center justify-between gap-3"><h2 className="text-head font-semibold">{suggestion.title}</h2><DecisionTag checkIn={checkIn} /></div>
              <p className="text-muted">{suggestion.reason}</p>
            </Card>
          )}
          <CopyButton text={summaryText({ checkIn, stats, previousWaist, suggestion, target: null })} />
          <AnswersCard checkIn={checkIn} editable={false} />
        </Column>
        <Column className="min-[700px]:max-lg:col-span-2"><LiftsCard stats={stats} /><Disclaimer /></Column>
      </Columns>
    </Page>
  );
}
