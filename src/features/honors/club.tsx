"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Sheet } from "@/components/ui/sheet";
import type { DateString } from "@/lib/dates";
import { roleTitles, type ClubEvent, type Goal, type HandoverNote, type Meeting, type Person, type Task } from "@/lib/rules/honors";
import { EventForm, SpendingForm } from "./event-forms";
import { GoalForm, PickGoalsForm } from "./goal-forms";
import { MeetingForm } from "./meeting-form";
import { NoteForm } from "./note-form";
import { OfficerForm, OfficerList } from "./officers";
import { TaskForm, type TaskStart } from "./task-form";

/** What every club form needs to know. */
export type Club = { today: DateString; people: Person[]; events: ClubEvent[]; goals: Goal[] };
/** Which form is open. */
export type ClubSheet =
  | { kind: "task"; task?: Task; start?: TaskStart }
  | { kind: "goal"; goal?: Goal } | { kind: "pick-goals" }
  | { kind: "event"; event?: ClubEvent } | { kind: "spending"; event: ClubEvent }
  | { kind: "meeting"; meeting?: Meeting }
  | { kind: "note"; note?: HandoverNote; eventId?: string }
  | { kind: "officers" } | { kind: "officer"; person: Person };

const Context = createContext<{ club: Club; open: (sheet: ClubSheet) => void } | null>(null);
export function useClub() {
  const value = useContext(Context);
  if (!value) throw new Error("useClub needs a ClubProvider");
  return value;
}

function sheetTitle(sheet: ClubSheet): string {
  switch (sheet.kind) {
    case "task": return sheet.task ? "Edit task" : sheet.start?.meetingId ? "New action item" : "New task";
    case "goal": return sheet.goal?.title ?? "New goal";
    case "pick-goals": return "This term";
    case "event": return sheet.event ? "Edit event" : "New event";
    case "spending": return "Add spending";
    case "meeting": return sheet.meeting ? "Edit meeting" : "New meeting";
    case "note": return sheet.note ? "Edit note" : "New note";
    case "officers": return "Officers";
    case "officer": return roleTitles[sheet.person.role];
  }
}

/** Holds the one open form, so any row or button on a club page can open it. `initial` comes from an address such as ?new=task. */
export function ClubProvider({ club, initial, children }: { club: Club; initial: ClubSheet | null; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [sheet, setSheet] = useState(initial);
  // The + button can change the address while this page is already open.
  const asked = JSON.stringify(initial);
  const [seen, setSeen] = useState(asked);
  if (asked !== seen) {
    setSeen(asked);
    if (initial) setSheet(initial);
  }
  const close = useCallback(() => {
    setSheet(null);
    if (initial) router.replace(path, { scroll: false });
  }, [initial, path, router]);
  const backToOfficers = () => setSheet({ kind: "officers" });
  const value = useMemo(() => ({ club, open: setSheet }), [club]);

  const id = sheet && ("task" in sheet ? sheet.task?.id : "person" in sheet ? sheet.person.id : "");
  return (
    <Context value={value}>
      {children}
      {sheet && (
        <Sheet key={`${sheet.kind}${id ?? ""}`} open onClose={sheet.kind === "officer" ? backToOfficers : close} title={sheetTitle(sheet)}>
          {sheet.kind === "task" && <TaskForm task={sheet.task} start={sheet.start} onDone={close} />}
          {sheet.kind === "goal" && <GoalForm goal={sheet.goal} onDone={close} />}
          {sheet.kind === "pick-goals" && <PickGoalsForm onDone={close} />}
          {sheet.kind === "event" && <EventForm event={sheet.event} onDone={close} />}
          {sheet.kind === "spending" && <SpendingForm event={sheet.event} onDone={close} />}
          {sheet.kind === "meeting" && <MeetingForm meeting={sheet.meeting} onDone={close} />}
          {sheet.kind === "note" && <NoteForm note={sheet.note} eventId={sheet.eventId} onDone={close} />}
          {sheet.kind === "officers" && <OfficerList />}
          {sheet.kind === "officer" && <OfficerForm person={sheet.person} onDone={backToOfficers} />}
        </Sheet>
      )}
    </Context>
  );
}
