import Link from "next/link";
import { Card, CardHeader, PastelCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Column, Columns } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress-bar";
import { longDate, monthDayShort } from "@/lib/dates";
import { daysAway, money, splitEvents, type ClubEvent, type HonorsInput } from "@/lib/rules/honors";
import { ButtonLink } from "@/components/ui/button";
import { CornerButton, OpenButton } from "./open-buttons";
import { TaskList } from "./task-list";

/** One event: days left, budget and checklist, with the other events below. */
export function EventScreen({ event, club }: { event: ClubEvent; club: HonorsInput }) {
  const { today, events, tasks } = club;
  const checklist = tasks.filter((t) => t.event_id === event.id);
  const done = checklist.filter((t) => t.done_at).length;
  const past = event.date < today;
  return (
    <Columns>
      <Column>
        <PastelCard color={past ? "mint" : "lilac"}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-head font-semibold">{daysAway(event.date, today)}</h2>
            <CornerButton sheet={{ kind: "event", event }} label="Edit event" className="text-on-pastel" />
          </div>
          <p className="text-title leading-[1.15] font-semibold tracking-[-.01em] break-words">{event.title}</p>
          <p className="text-on-pastel-muted">{longDate(event.date)}</p>
          <ProgressBar tone="pastel" className="mt-2" label="Tasks done" value={done} max={checklist.length} />
          <p className="text-on-pastel-muted">{checklist.length ? `${done} of ${checklist.length} tasks done` : "No tasks yet"}</p>
          {past && <ButtonLink variant="onPastel" className="mt-3 self-start" href={`/honors/handover?new=note&event=${event.id}`}>Write a handover note</ButtonLink>}
        </PastelCard>
        <Budget event={event} />
        {event.notes && <Card><CardHeader title="Notes" /><p className="break-words whitespace-pre-line text-muted">{event.notes}</p></Card>}
      </Column>
      <Column>
        <Card>
          <CardHeader title="Checklist" />
          {checklist.length ? <TaskList tasks={checklist} show="owner" /> : <p className="text-muted">No tasks yet. Add the first one.</p>}
          <OpenButton sheet={{ kind: "task", start: { eventId: event.id } }}><Icon name="plus" size={18} />Add a task</OpenButton>
        </Card>
      </Column>
      <Column className="empty:hidden"><EventList events={events.filter((e) => e.id !== event.id)} club={club} /></Column>
    </Columns>
  );
}

function Budget({ event }: { event: ClubEvent }) {
  const { budget, spent } = event;
  const left = budget === null ? null : budget - spent;
  return (
    <Card>
      <CardHeader title="Budget" />
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-mid font-semibold break-all">{money(Math.abs(left ?? spent))}</span>
        <span className="text-small text-muted">{left === null ? "spent, no budget set" : `${left < 0 ? "over" : "left of"} ${money(budget!)}`}</span>
      </p>
      {budget !== null && <ProgressBar label="Budget spent" value={spent} max={budget} color={left! < 0 ? "var(--color-peach)" : undefined} />}
      <div className="flex items-center justify-between gap-3">
        <span className="text-small text-muted">{left !== null && `${money(spent)} spent`}</span>
        <OpenButton variant="plain" className="!px-0 !text-small" sheet={{ kind: "spending", event }}>Add spending</OpenButton>
      </div>
    </Card>
  );
}

/** Coming events first, then past ones with the newest first. */
export function EventList({ events, club, title = "Other events" }: { events: ClubEvent[]; club: HonorsInput; title?: string }) {
  if (!events.length) return null;
  const { nearest, later, past } = splitEvents(events, club.today);
  return (
    <Card>
      <CardHeader title={title} />
      <div>
        {[...(nearest ? [nearest] : []), ...later, ...past].map((e, i) => {
          const tasks = club.tasks.filter((t) => t.event_id === e.id);
          const done = tasks.filter((t) => t.done_at).length;
          const [month, day] = monthDayShort(e.date).split(" ");
          const detail = e.date < club.today
            ? `${done === tasks.length ? "Finished" : `${tasks.length - done} still open`}, ${e.budget === null ? `${money(e.spent)} spent` : `${money(e.spent)} of ${money(e.budget)}`}`
            : done ? `${done} ${done === 1 ? "task" : "tasks"} done` : tasks.length ? "No tasks started" : "No tasks yet";
          return (
            <Link key={e.id} href={`/honors/events/${e.id}`} className={`flex min-h-14 items-center gap-3 py-[9px] ${i ? "border-t border-line" : ""}`}>
              <DateBlock month={month} day={day} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-medium break-words">{e.title}</span>
                <span className="text-small break-words text-muted">{detail}</span>
              </span>
              <span className="shrink-0 text-small text-muted">{done} of {tasks.length}</span>
              <Icon name="right" size={16} className="text-muted" />
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

export function DateBlock({ month, day }: { month: string; day: string }) {
  return <span className="w-11 shrink-0 text-center text-small leading-[1.15] text-muted">{month}<b className="block text-[20px] font-semibold text-text">{day}</b></span>;
}
