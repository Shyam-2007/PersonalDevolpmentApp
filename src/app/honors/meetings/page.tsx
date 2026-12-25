import type { Metadata } from "next";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { Column, Columns } from "@/components/ui/page";
import { Tag } from "@/components/ui/tag";
import { ClubPage } from "@/features/honors/club-page";
import { DateBlock } from "@/features/honors/event-screen";
import { AgendaForm, MeetingRow, NewActionItem } from "@/features/honors/meeting-parts";
import { AddButton, CornerButton, OpenButton } from "@/features/honors/open-buttons";
import { TaskList } from "@/features/honors/task-list";
import { monthDayShort } from "@/lib/dates";
import { loadHonors } from "@/lib/goals";
import { carriedOver, dayAndDate, meetingTitle, onDay, plural, splitMeetings, type HonorsInput, type Meeting } from "@/lib/rules/honors";

export const metadata: Metadata = { title: "Club meetings" };

export default async function MeetingsPage({ searchParams }: PageProps<"/honors/meetings">) {
  const club = await loadHonors();
  const { today, meetings } = club;
  const { next, later, recent, earlier } = splitMeetings(meetings, today);
  return (
    <ClubPage subtitle={next ? `Next one is ${onDay(next.date, today).replace("on ", "")}` : "None planned"} sheet={(await searchParams).new === "meeting" ? { kind: "meeting" } : null}
      actions={<AddButton sheet={{ kind: "meeting" }} label="Add a meeting" />}>
      <Columns>
        <Column>
          {next ? <NextMeeting meeting={next} club={club} /> : (
            <EmptyState title="Meetings" text="Add your next meeting. Action items you write become tasks on the board.">
              <OpenButton variant="primary" sheet={{ kind: "meeting" }}>Add a meeting</OpenButton>
            </EmptyState>
          )}
        </Column>
        <Column className="empty:hidden">
          {recent && (
            <Card>
              <CardHeader title={dayAndDate(recent.date)}><CornerButton sheet={{ kind: "meeting", meeting: recent }} label={`Edit meeting: ${dayAndDate(recent.date)}`} /></CardHeader>
              <MeetingBody meeting={recent} club={club} />
            </Card>
          )}
        </Column>
        <Column className="empty:hidden">
          <MeetingList title="Later" meetings={later} club={club} />
          <MeetingList title="Earlier" meetings={earlier} club={club} />
        </Column>
      </Columns>
    </ClubPage>
  );
}

function NextMeeting({ meeting, club }: { meeting: Meeting; club: HonorsInput }) {
  const { today, meetings, tasks } = club;
  const isToday = meeting.date === today;
  const carried = carriedOver(meeting, meetings, tasks);
  const items = tasks.filter((t) => t.meeting_id === meeting.id);
  return (
    <Card>
      <div className="flex items-center gap-2">
        <h2 className="mr-auto text-head font-semibold">{dayAndDate(meeting.date)}</h2>
        <Tag color="lilac">{isToday ? "Today" : "Next"}</Tag>
        <CornerButton sheet={{ kind: "meeting", meeting }} label={`Edit meeting: ${dayAndDate(meeting.date)}`} />
      </div>
      {/* The key gives the boxes fresh text after the same meeting is changed in the edit sheet. */}
      <AgendaForm key={`${meeting.id}${meeting.agenda}${meeting.notes}`} meeting={meeting} isToday={isToday}>
        {carried.tasks.length > 0 && (
          <>
            <p className="text-small text-muted">Still open from {carried.from.length === 1 ? monthDayShort(carried.from[0].date) : "earlier meetings"}</p>
            <TaskList tasks={carried.tasks} show="owner" leaves />
          </>
        )}
      </AgendaForm>
      {(isToday || items.length > 0) && <ActionItems meeting={meeting} club={club} />}
    </Card>
  );
}

function ActionItems({ meeting, club }: { meeting: Meeting; club: HonorsInput }) {
  const items = club.tasks.filter((t) => t.meeting_id === meeting.id).sort((a, b) => Number(!a.done_at) - Number(!b.done_at));
  return (
    <>
      <h3 className="font-semibold">Action items</h3>
      {items.length > 0 && <TaskList tasks={items} show="owner" />}
      <NewActionItem meetingId={meeting.id} />
    </>
  );
}

function MeetingBody({ meeting, club }: { meeting: Meeting; club: HonorsInput }) {
  return (
    <>
      {[["Agenda", meeting.agenda], ["Notes", meeting.notes]].map(([heading, text]) => (
        <div key={heading}>
          <h3 className="font-semibold">{heading}</h3>
          <p className="break-words whitespace-pre-line text-muted">{text || `No ${heading.toLowerCase()} yet.`}</p>
        </div>
      ))}
      <ActionItems meeting={meeting} club={club} />
    </>
  );
}

function MeetingList({ title, meetings, club }: { title: string; meetings: Meeting[]; club: HonorsInput }) {
  if (!meetings.length) return null;
  return (
    <Card>
      <CardHeader title={title} />
      <div>
        {meetings.map((m, i) => {
          const items = club.tasks.filter((t) => t.meeting_id === m.id);
          const open = items.filter((t) => !t.done_at).length;
          const [month, day] = monthDayShort(m.date).split(" ");
          return (
            <MeetingRow key={m.id} first={i === 0} date={<DateBlock month={month} day={day} />} title={meetingTitle(m)}
              detail={items.length ? plural(items.length, "action item") : "No action items"} status={items.length ? (open ? `${open} open` : "All done") : ""}>
              <MeetingBody meeting={m} club={club} />
              <OpenButton sheet={{ kind: "meeting", meeting: m }}>Edit meeting</OpenButton>
            </MeetingRow>
          );
        })}
      </div>
    </Card>
  );
}
