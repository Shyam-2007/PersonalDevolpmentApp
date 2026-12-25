import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/card";
import { Column, Columns } from "@/components/ui/page";
import { ClubPage } from "@/features/honors/club-page";
import { EventList, EventScreen } from "@/features/honors/event-screen";
import { AddButton, OpenButton } from "@/features/honors/open-buttons";
import { loadHonors } from "@/lib/goals";
import { splitEvents } from "@/lib/rules/honors";

export const metadata: Metadata = { title: "Club events" };

export default async function EventsPage({ searchParams }: PageProps<"/honors/events">) {
  const club = await loadHonors();
  const { nearest, later } = splitEvents(club.events, club.today);
  const coming = later.length + (nearest ? 1 : 0);
  return (
    <ClubPage subtitle={coming ? `${coming} coming up` : "Nothing coming up"} sheet={(await searchParams).new === "event" ? { kind: "event" } : null}
      actions={<AddButton sheet={{ kind: "event" }} label="Add an event" />}>
      {nearest ? <EventScreen event={nearest} club={club} /> : (
        <Columns>
          <Column>
            <EmptyState title="Events" text="Add an event and its checklist is made for you, counting back from the day.">
              <OpenButton variant="primary" sheet={{ kind: "event" }}>Add an event</OpenButton>
            </EmptyState>
          </Column>
          <Column className="empty:hidden"><EventList events={club.events} club={club} title="Past events" /></Column>
        </Columns>
      )}
    </ClubPage>
  );
}
