import { NextActionCard } from "@/components/goals/next-action";
import { ButtonLink } from "@/components/ui/button";
import type { Row } from "@/lib/db/rows";
import { finishedText, ideaLine, type OpenPractice } from "@/lib/rules/philosophy";
import type { NextAction } from "@/lib/rules/types";
import { AddBookButton } from "./book-form";
import { InlinePageBox, LogPageButton, type LogBook } from "./page-box";
import { PracticeNoteButton } from "./practice-buttons";
import { StartBookButton, type StartableBook } from "./start-book";

/** The block at the top of Today, with what its action needs right inside. */
export function NextBlock({ next, heavy, reading, wanted, justFinished, practice, log, note }: {
  next: NextAction; heavy: boolean; reading: LogBook | null; wanted: StartableBook | null;
  /** A book that reached its last page today and has no response yet. */
  justFinished: Row<"books"> | null;
  practice: OpenPractice | null; /** The address asks for the page box or the note. */ log: boolean; note: boolean;
}) {
  if (justFinished && ["start-book", "add-book", "write-response"].includes(next.key)) {
    return (
      <NextActionCard color="mint" doneHeading={justFinished.title} next={{ ...next, done: true, title: "You finished it", detail: finishedText(justFinished) }}>
        <ButtonLink href={`/philosophy/books/${justFinished.id}#response`} variant="onPastel">Write one page</ButtonLink>
        {next.key === "start-book" && wanted && <StartBookButton key={wanted.id} book={wanted} asked={log} variant="outline" label="Next book" />}
      </NextActionCard>
    );
  }
  return (
    <NextActionCard color="mint" doneHeading="Philosophy" next={next}>
      {next.key === "start-book" && wanted ? <StartBookButton key={wanted.id} book={wanted} asked={log} variant="onPastel" label={next.buttonLabel!} />
        : next.key === "add-book" ? <AddBookButton look="onPastel" asked={log} />
        : next.key === "read" && reading ? (heavy
          ? <LogPageButton key={`${reading.id} ${reading.page}`} book={reading} asked={log} variant="onPastel" />
          : <InlinePageBox key={`${reading.id} ${reading.page}`} book={reading} asked={log} />)
        : next.key === "practice-note" && practice
          ? <PracticeNoteButton id={practice.id} line={ideaLine(practice.card)} doneCount={practice.doneCount} variant="onPastel" asked={note} />
        : next.buttonLabel && <ButtonLink href={next.href} variant="onPastel">{next.buttonLabel}</ButtonLink>}
    </NextActionCard>
  );
}
