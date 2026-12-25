import type { Metadata } from "next";
import { NextActionCard } from "@/components/goals/next-action";
import { WeekRow } from "@/components/goals/week-row";
import { GoalHeader } from "@/components/shell/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Columns, Page } from "@/components/ui/page";
import { BlockedCard, ConceptCard } from "@/features/ai-learning/concept-card";
import { ExplainBox, type ExplainProps } from "@/features/ai-learning/explain-box";
import { NextButtons } from "@/features/ai-learning/next-buttons";
import { AddProject } from "@/features/ai-learning/project-forms";
import { aiTabs } from "@/features/ai-learning/view";
import { monthDayShort } from "@/lib/dates";
import { loadAi, loadWeek } from "@/lib/goals";
import {
  answersOf, draftOf, finishedThisMonth, isVideo, midSentence, monthlyProject, pathCount, planConcepts, resourceDone, safeUrl, sentence, sourceName,
  stageNames, summarizeAi, topic, weekRange, weeksAgo, type Concept,
} from "@/lib/rules/ai-learning";

export const metadata: Metadata = { title: "AI" };

// On a phone the columns dissolve and `order` puts the blocks in the order of the phone picture.
const column = "flex min-w-0 flex-col gap-3 max-[699px]:contents lg:gap-4";
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export default async function AiPage() {
  const [input, { week, settings }] = await Promise.all([loadAi(), loadWeek()]);
  const { today, concepts, explanations, projects } = input;
  const { next } = summarizeAi(input);
  const plan = planConcepts(input);
  const { concept } = plan;
  const { total, numberOf } = pathCount(concepts);
  const heavy = week.mode === "heavy";
  const project = monthlyProject(projects);
  const finished = finishedThisMonth(projects, today);
  const nextConcept = next.key === "again" ? plan.returning.find((r) => !r.answered)?.concept : concept;

  const box = (c: Concept, open: boolean, about?: string): ExplainProps => ({
    conceptId: c.id, attempt: answersOf(c, explanations).length, draft: draftOf(c, explanations)?.text ?? "", about, open,
    hasResource: safeUrl(c.resource_url) ? (isVideo(c.resource_url) ? "video" : "page") : null,
  });
  // Answered ones stay in the list without showing anything, so the message about the answer can stay until OK.
  const boxes = [
    ...plan.returning.map((r) => box(r.concept, !r.answered, `${capital(topic(r.concept))}, again`)),
    ...(concept ? [box(concept, !plan.answered && resourceDone(concept), plan.returning.length ? concept.title : undefined)] : []),
  ];
  const url = concept && safeUrl(concept.resource_url);

  return (
    <Page>
      <GoalHeader title="AI" subtitle={weekRange(today)} tabs={aiTabs} />
      <Columns>
        <div className={column}>
          <NextActionCard next={next} color="blue" doneHeading={next.key.startsWith("path") ? "Path" : "AI"}>
            {next.buttonLabel && <NextButtons actionKey={next.key} label={next.buttonLabel} conceptId={nextConcept?.id} resourceUrl={url} href={next.href} />}
          </NextActionCard>
          <div className="max-[699px]:order-last">
            <WeekRow week={week} settings={settings} detail={heavy ? `About ${week.heavyDailyMinutes} min a day for AI` : `About ${week.aiMinutes} min for AI`} />
          </div>
        </div>
        <div className={column}>
          {concept && (
            <ConceptCard key={concept.id} className="max-[699px]:order-1" id={concept.id} title={concept.title} answered={plan.answered}
              place={`Concept ${numberOf(concept.id)} of ${total}, ${midSentence(stageNames[concept.stage])}`}
              resource={concept.resource_title || url ? {
                verb: isVideo(url) ? "Watch" : "Read", title: concept.resource_title || sourceName(url), source: sourceName(url), url, done: resourceDone(concept),
              } : null}
              tryThis={concept.try_this ? { text: midSentence(concept.try_this), hint: concept.stage <= 2 ? "Paper is fine" : "Small and rough is fine", done: Boolean(concept.tried_at) } : null} />
          )}
          {plan.blocked && (
            <BlockedCard className="max-[699px]:order-1"
              rows={plan.returning.map((r) => ({ id: r.concept.id, title: capital(topic(r.concept)), from: weeksAgo(r.since, today), done: r.answered }))} />
          )}
          <Card className="max-[699px]:order-3">
            <CardHeader title="This month’s project" href={project || finished ? "/ai/projects" : undefined} linkLabel="Open projects" />
            {project ? (
              <div className="min-w-0">
                <p className="text-[22px] leading-[1.35] font-semibold break-words">{project.title}</p>
                <p className="break-words text-muted">{project.goal && `${sentence(project.goal)} `}{heavy ? "Paused while classes are heavy." : "About 4 hours."}</p>
              </div>
            ) : finished ? (
              <div className="min-w-0">
                <p className="text-[22px] leading-[1.35] font-semibold break-words">{finished.title}</p>
                <p className="text-muted">Finished {monthDayShort(finished.finished_on!)}. That is this month’s project done.</p>
              </div>
            ) : (
              <>
                <p className="text-muted">{heavy ? "Classes are heavy, so a project can wait." : "Pick something small you could finish in about 4 hours."}</p>
                {!heavy && <AddProject look="main" />}
              </>
            )}
          </Card>
        </div>
        <div className={column}>
          {boxes.map((b) => <ExplainBox key={b.conceptId} {...b} className="max-[699px]:order-2" />)}
        </div>
      </Columns>
    </Page>
  );
}
