import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { weekdayName } from "@/lib/dates";
import { fromBook, ideaLine, PRACTICE_DAYS, type OpenPractice } from "@/lib/rules/philosophy";
import { PracticeDays, PracticeNoteButton } from "./practice-buttons";

/** "Live it": this week's practice, or an invitation to pick one. */
export function PracticeCard({ practice, bookTitle, offerNote }: { practice: OpenPractice | null; bookTitle: string | null; /** False when the block at the top already does. */ offerNote: boolean }) {
  if (!practice) {
    return (
      <Card>
        <CardHeader title="Live it" />
        <p className="text-muted">Pick one idea and try it for {PRACTICE_DAYS} days.</p>
        <ButtonLink href="/philosophy/ideas" variant="primary">Pick an idea</ButtonLink>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader title="Live it" />
      <div>
        <p className="text-[20px] leading-[1.3] font-medium break-words">{ideaLine(practice.card)}</p>
        <p className="text-small break-words text-muted">
          {[bookTitle && fromBook(bookTitle), practice.over ? `The ${PRACTICE_DAYS} days are over.` : `Day ${practice.day} of ${PRACTICE_DAYS}.`].filter(Boolean).join(" ")}
        </p>
      </div>
      <PracticeDays id={practice.id} over={practice.over} days={practice.days.map((d) => ({ ...d, name: weekdayName(d.date) }))} />
      {practice.over && offerNote && <PracticeNoteButton id={practice.id} line={ideaLine(practice.card)} doneCount={practice.doneCount} variant="primary" />}
    </Card>
  );
}
