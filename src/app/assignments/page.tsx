import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";
import { AssignmentButton } from "@/features/assignments/assignment-form";
import { AssignmentList } from "@/features/assignments/assignment-list";
import { CanvasFailed, CanvasHeader } from "@/features/assignments/canvas-header";
import { loadCanvasTimes, loadClasswork } from "@/features/assignments/load";
import { MisfitCard } from "@/features/assignments/misfit-card";
import { isCheckDue, lastCheckFailed } from "@/features/assignments/plan-sync";
import { isCanvasConnected } from "@/features/assignments/sync";
import { TodayBlock } from "@/features/assignments/today-block";
import { TodaySteps } from "@/features/assignments/today-steps";
import { TurnInCard } from "@/features/assignments/turn-in-card";
import { courseNames, listItems, stepLine, weekDays, whenWords } from "@/features/assignments/view";
import { WeekCard } from "@/features/assignments/week-card";
import { getNow } from "@/lib/dates/now";
import { dayWord, dueWords, findMisfits, summarizeToday, turnInQuestions } from "@/lib/rules/assignments";

export const metadata: Metadata = { title: "Assignments" };

export default async function AssignmentsPage() {
  const [plan, times, { instant }] = await Promise.all([loadClasswork(), loadCanvasTimes(), getNow()]);
  const { today } = plan;
  const connected = isCanvasConnected();
  const failed = connected && lastCheckFailed(times);
  const savedWhen = times.last_synced_at && whenWords(times.last_synced_at, today);
  const status = !connected ? "Canvas is not connected yet"
    : failed ? "Canvas did not answer" : savedWhen ? `Canvas checked ${savedWhen}` : "Canvas not checked yet";
  const header = <CanvasHeader status={status} checkOnOpen={connected && isCheckDue(times, instant)} />;
  const problem = failed && <CanvasFailed savedWhen={savedWhen || null} />;

  if (!plan.assignments.length) {
    return (
      <Page>
        {header}
        <Columns>
          <Column>
            {problem}
            <Card id="today">
              <h2 className="text-head font-semibold">No classwork yet</h2>
              <p className="text-muted">
                {connected ? "Your Canvas assignments appear here by themselves. You can also add one yourself."
                  : "Add your Canvas calendar link to the app’s settings file. Your assignments then appear here by themselves."}
              </p>
              <AssignmentButton look="main" />
            </Card>
          </Column>
        </Columns>
      </Page>
    );
  }

  const misfits = findMisfits(plan);
  const steps = summarizeToday(plan).steps;
  const questions = turnInQuestions(plan);
  const asked = questions[0];
  return (
    <Page>
      {header}
      <Columns>
        <Column>
          {problem}
          <TodayBlock plan={plan} misfits={misfits} id={steps.length ? undefined : "today"} />
          <MisfitCard plan={plan} misfits={misfits} />
          {steps.length > 0 && <TodaySteps steps={steps.map((p) => stepLine(p, `${p.assignment.title}, ${dueWords(p.assignment.due_date, today)}`))} />}
        </Column>
        <Column>
          {asked && (
            <TurnInCard key={asked.id} id={asked.id} title={asked.title} count={questions.length} className="lg:order-1"
              detail={`Was due ${dayWord(asked.due_date, today)}.${asked.feed_uid ? " Canvas does not tell this app." : ""}`} />
          )}
          <WeekCard days={weekDays(plan)} dailyCap={plan.settings.daily_cap_minutes} stopTime={plan.settings.stop_time} />
        </Column>
        <Column><AssignmentList items={listItems(plan, asked?.id)} courses={courseNames(plan)} /></Column>
      </Columns>
    </Page>
  );
}
