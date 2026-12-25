import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClubPage } from "@/features/honors/club-page";
import { EventScreen } from "@/features/honors/event-screen";
import { AddButton } from "@/features/honors/open-buttons";
import { loadHonors } from "@/lib/goals";

export const metadata: Metadata = { title: "Club event" };

export default async function EventPage({ params }: PageProps<"/honors/events/[id]">) {
  const [{ id }, club] = await Promise.all([params, loadHonors()]);
  const event = club.events.find((e) => e.id === id);
  if (!event) notFound();
  const coming = club.events.filter((e) => e.date >= club.today).length;
  return (
    <ClubPage subtitle={coming ? `${coming} coming up` : "Nothing coming up"} actions={<AddButton sheet={{ kind: "event" }} label="Add an event" />}>
      <EventScreen event={event} club={club} />
    </ClubPage>
  );
}
