import { longDate, type DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import { money, plural, type ClubEvent } from "./words";

export type HandoverNote = Row<"club_handover_notes">;
const fullDate = (date: DateString) => `${longDate(date)}, ${date.slice(0, 4)}`;

/** All notes as one plain text file, in the order given. */
export function handoverFile(notes: HandoverNote[], events: ClubEvent[], today: DateString): string {
  const blocks = notes.map((note) => {
    const event = events.find((e) => e.id === note.event_id);
    const spent = event && (event.budget !== null ? `, spent ${money(event.spent)} of ${money(event.budget)}` : event.spent > 0 ? `, spent ${money(event.spent)}` : "");
    const parts = [["What worked", note.worked], ["What to change", note.change], ["Details", note.details]].filter(([, text]) => text.trim());
    return [
      `${note.title}\n${"-".repeat(Math.min(note.title.length, 60))}`,
      ...(event ? [`Event: ${event.title}, ${fullDate(event.date)}${spent}`] : []),
      ...parts.map(([heading, text]) => `${heading}:\n${text.trim()}`),
    ].join("\n\n");
  });
  const head = `HONORS CLUB HANDOVER NOTES\n${plural(notes.length, "note")}, newest first. Saved ${fullDate(today)}.`;
  return `${[head, ...blocks].join("\n\n\n")}\n`;
}
