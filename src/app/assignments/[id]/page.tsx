import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader, PastelCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Column, Columns, Page } from "@/components/ui/page";
import { AssignmentButton } from "@/features/assignments/assignment-form";
import { safeUrl } from "@/features/assignments/feed";
import { FinishButton } from "@/features/assignments/finish-buttons";
import { loadClasswork } from "@/features/assignments/load";
import { StepList } from "@/features/assignments/step-list";
import { dateOf, longDate, monthDayShort, weekdayName, type DateString } from "@/lib/dates";
import { check, must } from "@/lib/db/result";
import type { Row } from "@/lib/db/rows";
import { requireUser } from "@/lib/db/server";
import { capital, countSteps, dayWord, longMinutes } from "@/lib/rules/assignments";

export const metadata: Metadata = { title: "Assignment" };

/** "Two steps, today and tomorrow" */
function planWords(open: Row<"assignment_steps">[], today: DateString): string {
  const days = [...new Set(open.flatMap((s) => s.planned_date ?? []))].sort().map((d) => dayWord(d, today));
  const noDay = open.filter((s) => !s.planned_date).length;
  const when = days.length > 2 ? `${days[0]} to ${days.at(-1)}` : days.join(" and ");
  return [countSteps(open.length), when, noDay && (noDay === open.length ? "not planned yet" : `${noDay} without a day`)].filter(Boolean).join(", ");
}

export default async function AssignmentPage({ params }: PageProps<"/assignments/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const { db } = await requireUser();
  // First, because it can move steps to new days.
  const { today } = await loadClasswork();
  const [assignment, steps] = await Promise.all([
    db.from("assignments").select("*").eq("id", id).maybeSingle().then(check),
    db.from("assignment_steps").select("*").eq("assignment_id", id).order("position").order("created_at").order("id").then(must),
  ]);
  if (!assignment) notFound();

  const { title, course, due_date: due, description, done_at: doneAt } = assignment;
  const open = steps.filter((s) => !s.done_at);
  const dueText = `${due < today ? "was due" : "due"} ${weekdayName(due)}, ${monthDayShort(due)}`;
  const url = safeUrl(assignment.url);
  const allTicked = steps.length > 0 && open.length === 0;
  const act = "text-[28px] leading-[1.15] font-semibold tracking-[-0.01em]";

  return (
    <Page>
      <PageHeader title={title} subtitle={course ? `${course}, ${dueText}` : capital(dueText)} back={{ href: "/assignments", label: "Back to assignments" }}
        actions={!assignment.feed_uid && <AssignmentButton look="edit" existing={{ id, title, course, dueDate: due }} />} />
      <Columns>
        <Column>
          {doneAt ? (
            <PastelCard color="mint">
              <h2 className="text-head font-semibold">Finished</h2>
              <p className={act}>Turned in</p>
              <p className="text-on-pastel-muted">You marked it finished on {longDate(dateOf(doneAt))}.</p>
              <FinishButton id={id} look="undo" />
            </PastelCard>
          ) : allTicked ? (
            <PastelCard color="mint">
              <h2 className="text-head font-semibold">Every step is done</h2>
              <p className={act}>Turned in?</p>
              <p className="text-on-pastel-muted">It stays on your list until you say so.</p>
              <FinishButton id={id} look="ask" />
            </PastelCard>
          ) : (
            <PastelCard color="yellow">
              <h2 className="text-head font-semibold">Left to do</h2>
              {open.length ? (
                <>
                  <p className="text-huge font-semibold tracking-[-0.02em]">{longMinutes(open.reduce((sum, s) => sum + s.minutes, 0))}</p>
                  <p className="text-on-pastel-muted">{planWords(open, today)}</p>
                </>
              ) : <p className={act}>No steps yet</p>}
            </PastelCard>
          )}
        </Column>
        <Column>
          <StepList assignmentId={id} today={today} finished={doneAt !== null} steps={steps.map((s) => ({
            id: s.id, title: s.title, minutes: s.minutes, position: s.position, day: s.planned_date, movedByHand: s.moved_by_hand, done: s.done_at !== null,
            detail: !s.planned_date ? (s.done_at ? "Done" : "Doesn’t fit yet") : `${capital(dayWord(s.planned_date, today))}${s.moved_by_hand ? ", moved by you" : ""}`,
          }))} />
        </Column>
        <Column>
          {(description || url || assignment.feed_uid) && (
            <Card>
              <CardHeader title="Instructions" />
              <p className="break-words whitespace-pre-line text-muted">{description || "Canvas sent no instructions for this one."}</p>
              {url && (
                <a href={url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-button bg-input px-[18px] font-semibold">
                  Open in Canvas<Icon name="external" size={18} strokeWidth={2} /><span className="sr-only">(new tab)</span>
                </a>
              )}
            </Card>
          )}
          {!doneAt && !allTicked && <Card><FinishButton id={id} look="quiet" /></Card>}
        </Column>
      </Columns>
    </Page>
  );
}
