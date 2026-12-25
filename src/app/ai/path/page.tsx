import type { Metadata } from "next";
import { GoalHeader } from "@/components/shell/page-header";
import { PastelCard } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress-bar";
import { AddConcept, PathList } from "@/features/ai-learning/path-list";
import { aiTabs, pathItems } from "@/features/ai-learning/view";
import { monthDayShort } from "@/lib/dates";
import { loadAi } from "@/lib/goals";
import { expectedFinish, pathCount } from "@/lib/rules/ai-learning";

export const metadata: Metadata = { title: "AI path" };

export default async function AiPathPage() {
  const input = await loadAi();
  const { total, clear } = pathCount(input.concepts);
  const finish = expectedFinish(input);
  return (
    <Page>
      <GoalHeader title="AI" subtitle="One concept a week" tabs={aiTabs} actions={<AddConcept />} />
      <Columns>
        <Column>
          {finish ? (
            <PastelCard color="blue">
              <h2 className="text-head font-semibold">Concepts explained</h2>
              <p className="text-huge font-semibold tracking-[-.02em]">{clear} <span className="text-title">of {total}</span></p>
              <ProgressBar tone="pastel" value={clear} max={total} label="Concepts explained" />
              <p className="text-on-pastel-muted">At one a week, the last one lands around {monthDayShort(finish)}{finish.slice(0, 4) === input.today.slice(0, 4) ? "" : `, ${finish.slice(0, 4)}`}.</p>
            </PastelCard>
          ) : (
            <PastelCard color="mint">
              <h2 className="text-head font-semibold">Path</h2>
              <p className="text-title leading-[1.15] font-semibold tracking-[-.01em]">{total ? `All ${total} explained` : "Nothing on your path"}</p>
              <p className="text-on-pastel-muted">{total ? "Add your own concepts, or keep going with projects." : "Add a concept, or bring back one you skipped."}</p>
            </PastelCard>
          )}
        </Column>
        <PathList items={pathItems(input)} />
      </Columns>
    </Page>
  );
}
