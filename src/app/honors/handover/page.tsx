import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PastelCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Column, Columns } from "@/components/ui/page";
import { ClubPage } from "@/features/honors/club-page";
import { loadNotes } from "@/features/honors/load-notes";
import { AddButton, CornerButton, OpenButton } from "@/features/honors/open-buttons";
import { monthDayShort } from "@/lib/dates";
import { loadHonors } from "@/lib/goals";
import { plural, type ClubEvent, type HandoverNote } from "@/lib/rules/honors";

export const metadata: Metadata = { title: "Club handover" };

export default async function HandoverPage({ searchParams }: PageProps<"/honors/handover">) {
  const [{ events }, notes, query] = await Promise.all([loadHonors(), loadNotes(), searchParams]);
  const eventId = events.find((e) => e.id === query.event)?.id;
  return (
    <ClubPage subtitle="For the next president" sheet={query.new === "note" ? { kind: "note", eventId } : null} actions={<AddButton sheet={{ kind: "note" }} label="Write a note" />}>
      <Columns>
        <Column>
          {notes.length ? (
            <PastelCard color="lilac">
              <h2 className="text-head font-semibold">Saved so far</h2>
              <p className="text-title leading-[1.15] font-semibold tracking-[-.01em]">{plural(notes.length, "note")}</p>
              <p className="text-on-pastel-muted">One text file the next president can read anywhere.</p>
              <ButtonLink variant="onPastel" className="mt-3 self-start" href="/honors/handover/download" prefetch={false} download>
                <Icon name="download" size={18} strokeWidth={2} />Download all notes
              </ButtonLink>
            </PastelCard>
          ) : (
            <EmptyState title="Handover" text="After each event, save what worked. The next president starts from here.">
              <OpenButton variant="primary" sheet={{ kind: "note" }}>Write a note</OpenButton>
            </EmptyState>
          )}
        </Column>
        {/* Newest first on a phone, and side by side on a laptop. */}
        {[0, 1].map((side) => (
          <Column key={side} className="max-[699px]:contents">
            {notes.map((note, i) => i % 2 === side && <Note key={note.id} note={note} event={events.find((e) => e.id === note.event_id)} order={i + 1} />)}
          </Column>
        ))}
      </Columns>
    </ClubPage>
  );
}

function Note({ note, event, order }: { note: HandoverNote; event?: ClubEvent; order: number }) {
  return (
    <Card style={{ order }}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-head font-semibold break-words">{note.title}</h2>
        <CornerButton sheet={{ kind: "note", note }} label={`Edit note: ${note.title}`} icon="right" />
      </div>
      <p className="-mt-2 text-small break-words text-muted">{event ? `${event.title === note.title ? "Event" : event.title}, ${monthDayShort(event.date)}` : "No event"}</p>
      {[["What worked", note.worked], ["What to change", note.change], ["Details", note.details]].map(([heading, text]) => text && (
        <div key={heading}><h3 className="font-semibold">{heading}</h3><p className="break-words whitespace-pre-line text-muted">{text}</p></div>
      ))}
    </Card>
  );
}
