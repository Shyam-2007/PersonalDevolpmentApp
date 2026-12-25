import type { Metadata } from "next";
import { GoalHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";
import { NewIdeaButton } from "@/features/philosophy/idea-form";
import { IdeaList } from "@/features/philosophy/idea-list";
import { ideaBooks, ideaCard, tabs } from "@/features/philosophy/view";
import { loadPhilosophy } from "@/lib/goals";
import { ideaLine, openPractice, PRACTICE_DAYS } from "@/lib/rules/philosophy";

export const metadata: Metadata = { title: "Ideas" };

export default async function IdeasPage({ searchParams }: PageProps<"/philosophy/ideas">) {
  const [{ new: add, book }, input] = await Promise.all([searchParams, loadPhilosophy()]);
  const from = ideaBooks(input);
  const practice = openPractice(input);
  const ideas = input.ideaCards.map(ideaCard);
  const startBook = typeof book === "string" && ideas.some((i) => i.bookId === book) ? book : null;
  return (
    <Page>
      <GoalHeader title="Philosophy" subtitle={`${ideas.length} saved`} tabs={tabs} actions={<NewIdeaButton look="icon" from={from} asked={add === "idea"} />} />
      {ideas.length === 0 ? (
        <Columns>
          <Column>
            <EmptyState title="Ideas" text="When a line stops you, save it here with what it means to you."><NewIdeaButton look="primary" from={from} /></EmptyState>
          </Column>
        </Columns>
      ) : (
        <IdeaList key={startBook ?? ""} ideas={ideas} from={from} startBook={startBook} living={practice && {
          ideaId: practice.card.id, line: ideaLine(practice.card),
          status: practice.over ? "Your week is over" : `Living it, day ${practice.day} of ${PRACTICE_DAYS}`,
        }} />
      )}
    </Page>
  );
}
