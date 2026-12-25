"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/chips";
import { SelectInput } from "@/components/ui/fields";
import { Column, Columns } from "@/components/ui/page";
import { Tag } from "@/components/ui/tag";
import { bareQuote } from "@/lib/rules/philosophy";
import { EditIdeaButton, stances, type IdeaBooks, type IdeaCard } from "./idea-form";
import { LiveItButton } from "./practice-buttons";

type Filter = "all" | IdeaCard["stance"] | "book";
const filters: { value: Filter; label: string }[] = [{ value: "all", label: "All" }, ...stances, { value: "book", label: "By book" }];
const colors = { agree: "mint", disagree: "peach", unsure: "yellow" } as const;

/** Idea cards, newest first, with filters. */
export function IdeaList({ ideas, from, living, startBook, notes }: {
  ideas: IdeaCard[]; from: IdeaBooks;
  living: { ideaId: string; line: string; /** "Day 4 of 7" */ status: string } | null;
  /** Notes from finished practice weeks, newest first. */
  notes: { id: string; ideaId: string; week: string; text: string }[];
  /** The book the address asks for. */
  startBook: string | null;
}) {
  const [filter, setFilter] = useState<Filter>(startBook ? "book" : "all");
  const titles = new Map(from.books.map((b) => [b.id, b.title]));
  const withIdeas = from.books.filter((b) => ideas.some((i) => i.bookId === b.id));
  const [picked, setPicked] = useState(startBook);
  const book = withIdeas.find((b) => b.id === picked)?.id ?? withIdeas[0]?.id ?? "";
  const shown = ideas.filter((i) => filter === "all" || (filter === "book" ? i.bookId === (book || null) : i.stance === filter));
  // One list on a phone. On wider screens every card is its own grid cell, read left to right.
  return (
    <>
      <FilterChips label="Show ideas" options={filters} value={filter} onChange={setFilter} />
      {filter === "book" && withIdeas.length > 0 && (
        <div className="flex lg:max-w-sm">
          <SelectInput label="Book" value={book} onChange={(e) => setPicked(e.target.value)}>
            {withIdeas.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </SelectInput>
        </div>
      )}
      {shown.length === 0 && <Card><p className="text-muted">No ideas here yet.</p></Card>}
      <Columns>
        {shown.map((idea) => {
          const title = idea.bookId && titles.get(idea.bookId);
          const source = [title, idea.page && `${title ? "page" : "Page"} ${idea.page}`].filter(Boolean).join(", ") || "No book";
          return (
            <Column key={idea.id}>
              <Card id={`idea-${idea.id}`} className="scroll-mt-4">
                <p className="text-[20px] leading-[1.3] font-medium break-words">{idea.quote ? `“${bareQuote(idea.quote)}”` : idea.meaning}</p>
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 text-small break-words text-muted">{source}</p>
                  <EditIdeaButton idea={idea} from={from} living={living?.ideaId === idea.id} />
                </div>
                {idea.quote && idea.meaning && (
                  <div>
                    <h3 className="font-semibold">What it means</h3>
                    <p className="break-words whitespace-pre-line text-muted">{idea.meaning}</p>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <Tag color={colors[idea.stance]}>{stances.find((s) => s.value === idea.stance)!.label}</Tag>
                  {idea.why && <p className="min-w-0 flex-1 break-words text-muted">{idea.why}</p>}
                </div>
                {notes.filter((n) => n.ideaId === idea.id).map((n) => (
                  <div key={n.id}>
                    <h3 className="font-semibold">How the week went</h3>
                    <p className="text-small text-muted">{n.week}</p>
                    <p className="break-words whitespace-pre-line text-muted">{n.text}</p>
                  </div>
                ))}
                {living?.ideaId === idea.id
                  ? <p className="flex min-h-11 items-center justify-center font-semibold text-muted">{living.status}</p>
                  : <LiveItButton ideaId={idea.id} current={living?.line ?? null} />}
              </Card>
            </Column>
          );
        })}
      </Columns>
    </>
  );
}
