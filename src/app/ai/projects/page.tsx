import type { Metadata } from "next";
import { GoalHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";
import { Tag } from "@/components/ui/tag";
import { ExternalLink } from "@/features/ai-learning/external-link";
import { AddProject, MonthProject, NoteButton } from "@/features/ai-learning/project-forms";
import { aiTabs } from "@/features/ai-learning/view";
import { monthDayShort } from "@/lib/dates";
import { loadAi } from "@/lib/goals";
import { monthlyProject, safeUrl, sentence, type Project } from "@/lib/rules/ai-learning";

export const metadata: Metadata = { title: "AI projects" };

function Part({ title, text }: { title: string; text: string }) {
  return text ? <div className="min-w-0"><h3 className="font-semibold">{title}</h3><p className="break-words whitespace-pre-wrap text-muted">{text}</p></div> : null;
}
function ProjectCard({ project, children, when }: { project: Project; when: string; children: React.ReactNode }) {
  const open = project.status === "active";
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-head font-semibold break-words">{project.title}</h2>
        <Tag color={open ? "plain" : "mint"}>{open ? "Open" : "Finished"}</Tag>
      </div>
      <p className="-mt-2 text-small text-muted">{when}</p>
      {children}
    </Card>
  );
}

export default async function AiProjectsPage() {
  const { projects } = await loadAi();
  const month = monthlyProject(projects);
  const others = projects.filter((p) => p.status === "active" && p.id !== month?.id);
  const finished = projects.filter((p) => p.status === "finished").sort((a, b) => (b.finished_on ?? "").localeCompare(a.finished_on ?? ""));
  const first = projects.find((p) => !p.monthly);
  return (
    <Page>
      <GoalHeader title="AI" subtitle="One small project a month" tabs={aiTabs} actions={<AddProject look="icon" activeTitle={month?.title} />} />
      <Columns>
        <Column>
          {month ? (
            <MonthProject key={month.id} id={month.id} title={month.title} note={month.latest_note}
              detail={`${month.goal ? `${sentence(month.goal)} ` : ""}Started ${monthDayShort(month.started_on)}, about 4 hours.`} />
          ) : (
            <Card>
              <h2 className="text-head font-semibold">This month’s project</h2>
              <p className="text-muted">Pick something small you could finish in about 4 hours.</p>
              <AddProject look="main" />
            </Card>
          )}
        </Column>
        <Column>
          {others.map((p) => (
            <ProjectCard key={p.id} project={p} when={`${p.id === first?.id ? "Project number one, started" : "Started"} ${monthDayShort(p.started_on)}`}>
              {p.latest_note ? <Part title="Latest note" text={p.latest_note} /> : <Part title="Goal" text={p.goal} />}
              <NoteButton id={p.id} title={p.title} note={p.latest_note} variant="quiet" />
            </ProjectCard>
          ))}
        </Column>
        <Column>
          {finished.map((p) => {
            const url = safeUrl(p.url);
            return (
              <ProjectCard key={p.id} project={p} when={p.finished_on ? `Finished ${monthDayShort(p.finished_on)}` : "Finished"}>
                <Part title="Built" text={p.built} /><Part title="Broke" text={p.broke} /><Part title="Learned" text={p.learned} />
                {url && <ExternalLink href={url} look="quiet">Open the project</ExternalLink>}
              </ProjectCard>
            );
          })}
        </Column>
      </Columns>
    </Page>
  );
}
