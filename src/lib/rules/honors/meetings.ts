import type { DateString } from "@/lib/dates";
import type { Meeting, Task } from "./words";

/** The next meeting (today's counts), further ones, the most recent and the ones before it. */
export function splitMeetings(meetings: Meeting[], today: DateString) {
  const byDate = [...meetings].sort((a, b) => a.date.localeCompare(b.date));
  const [next = null, ...later] = byDate.filter((m) => m.date >= today);
  const [recent = null, ...earlier] = byDate.filter((m) => m.date < today).reverse();
  return { next, later, recent, earlier };
}

/** Action items from meetings before this one that are still open. An item keeps carrying over until it is done. */
export function carriedOver(meeting: Meeting, meetings: Meeting[], tasks: Task[]): { tasks: Task[]; from: Meeting[] } {
  const before = meetings.filter((m) => m.date < meeting.date);
  const open = tasks.filter((t) => !t.done_at && before.some((m) => m.id === t.meeting_id));
  return { tasks: open, from: before.filter((m) => open.some((t) => t.meeting_id === m.id)) };
}

/** The first line of the agenda, for lists. */
export const meetingTitle = (meeting: Meeting) => meeting.agenda.split("\n").map((l) => l.trim()).find(Boolean) ?? "Meeting";
