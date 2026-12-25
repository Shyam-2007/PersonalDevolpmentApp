import type { Metadata } from "next";
import { NextActionCard } from "@/components/goals/next-action";
import { WeekRow } from "@/components/goals/week-row";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Column, Columns } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ClubPage } from "@/features/honors/club-page";
import { FinishedGoals, GoalList } from "@/features/honors/goal-list";
import { NextButtons } from "@/features/honors/next-buttons";
import { OpenButton } from "@/features/honors/open-buttons";
import { TaskList } from "@/features/honors/task-list";
import { dateOf, monthDayShort, weekStart } from "@/lib/dates";
import { loadHonors, loadWeek } from "@/lib/goals";
import {
  activeGoals, carriedOver, dayAndDate, daysAway, findNext, goalWords, honorsSettings, isFinished, isReviewDue, nextReviewDate, onDay, plural, splitEvents,
  splitMeetings, termOf, weekToReview, type HonorsInput,
} from "@/lib/rules/honors";

export const metadata: Metadata = { title: "Honors Club" };

// On a phone the columns dissolve, and these classes put the blocks in one line in the mockup's order.
const column = "max-[699px]:contents";

export default async function HonorsPage() {
  const [club, { week, settings }] = await Promise.all([loadHonors(), loadWeek()]);
  const { today, goals } = club;
  const active = activeGoals(goals);
  const found = findNext(club);
  return (
    <ClubPage subtitle={`${active[0]?.term || termOf(today)} term`}>
      <Columns>
        <Column className={column}>
          <NextActionCard next={found.next} color="lilac" doneHeading="Honors Club">
            {found.next.buttonLabel && <NextButtons {...found} />}
          </NextActionCard>
          <div className="max-[699px]:order-5"><ReviewCard club={club} /></div>
          <div className="max-[699px]:order-6"><WeekRow week={week} settings={settings} detail={`About ${settings.club_minutes} min for the club`} /></div>
        </Column>
        <Column className={column}>
          {goals.length > 0 && (
            <Card className="max-[699px]:order-2">
              <CardHeader title="This term" />
              {active.length > 0 && <GoalList rows={active.map((goal) => ({ goal, text: goalWords(goal) }))} />}
              {active.length < honorsSettings.maxActiveGoals && <OpenButton sheet={{ kind: "goal" }}>Add a goal</OpenButton>}
              <FinishedGoals goals={goals.filter((g) => g.done_at).map((goal) => ({ goal, text: `Finished ${monthDayShort(dateOf(goal.done_at!))}` }))} />
            </Card>
          )}
          <div className="max-[699px]:order-4"><MeetingCard club={club} /></div>
        </Column>
        <Column className={column}><div className="max-[699px]:order-3"><EventCard club={club} /></div></Column>
      </Columns>
    </ClubPage>
  );
}

function EventCard({ club }: { club: HonorsInput }) {
  const { today, events, tasks } = club;
  const event = splitEvents(events, today).nearest;
  if (!event) {
    return (
      <Card>
        <CardHeader title="Next event" />
        <p className="text-muted">Nothing planned yet.</p>
        <ButtonLink href="/honors/events?new=event">Add an event</ButtonLink>
      </Card>
    );
  }
  const checklist = tasks.filter((t) => t.event_id === event.id);
  const done = checklist.filter((t) => t.done_at).length;
  const next = checklist.find((t) => !t.done_at);
  const away = daysAway(event.date, today);
  return (
    <Card>
      <CardHeader title="Next event" href={`/honors/events/${event.id}`} linkLabel="Open the next event" />
      <div>
        <p className="text-[22px] leading-[1.35] font-semibold break-words">{event.title}</p>
        <p className="text-muted">{dayAndDate(event.date)}, {away.toLowerCase()}</p>
      </div>
      <div className="flex items-center gap-3">
        <ProgressBar className="flex-1" label="Event tasks done" value={done} max={checklist.length} />
        <span className="text-small text-muted">{done} of {plural(checklist.length, "task")}</span>
      </div>
      {next && <div className="border-t border-line"><TaskList tasks={[next]} show="owner-due" leaves /></div>}
    </Card>
  );
}

function MeetingCard({ club }: { club: HonorsInput }) {
  const { today, meetings, tasks } = club;
  const { next } = splitMeetings(meetings, today);
  if (!next) {
    return (
      <Card>
        <CardHeader title="Next meeting" />
        <p className="text-muted">No meeting planned yet.</p>
        <ButtonLink href="/honors/meetings?new=meeting">Add a meeting</ButtonLink>
      </Card>
    );
  }
  const open = carriedOver(next, meetings, tasks).tasks.length;
  return (
    <Card>
      <CardHeader title="Next meeting" href="/honors/meetings" linkLabel="Open the next meeting" />
      <div>
        <p className="text-[22px] leading-[1.35] font-semibold">{next.date === today ? "Today" : dayAndDate(next.date)}</p>
        <p className="text-muted">{next.agenda.trim() ? "Agenda is ready." : "No agenda yet."}{open > 0 && ` ${plural(open, "open item")} from last time.`}</p>
      </div>
    </Card>
  );
}

function ReviewCard({ club: { today, reviews } }: { club: HonorsInput }) {
  const due = isReviewDue(reviews, today);
  const row = reviews.find((r) => r.week_start === weekToReview(reviews, today));
  const finished = !!row && isFinished(row) && row.week_start === weekStart(today);
  const next = nextReviewDate(reviews, today);
  const minutes = honorsSettings.reviewMinutes;
  return (
    <Card>
      <CardHeader title="Weekly review" />
      <p className="text-muted">
        {finished && !due ? `Done for this week. Next one is ${onDay(next, today).replace("on ", "")}.`
          : `Three short questions, about ${minutes} minutes. ${due ? "It is ready now." : `Next one is ${onDay(next, today).replace("on ", "")}.`}`}
      </p>
      <ButtonLink href="/honors/review">{finished ? "Open it" : row ? "Continue" : due ? "Start" : "Start early"}</ButtonLink>
    </Card>
  );
}
