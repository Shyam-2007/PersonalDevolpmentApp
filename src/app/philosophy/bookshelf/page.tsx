import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { GoalHeader } from "@/components/shell/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Column, Columns, Page } from "@/components/ui/page";
import { Tag } from "@/components/ui/tag";
import { AddBookButton, ReorderButton } from "@/features/philosophy/book-form";
import { Cover } from "@/features/philosophy/cover";
import { StartBookButton } from "@/features/philosophy/start-book";
import { startable, tabs } from "@/features/philosophy/view";
import type { Row } from "@/lib/db/rows";
import { loadPhilosophy } from "@/lib/goals";
import { count, currentPage, finishedBooks, pageText, readingBooks, shelfOrder, shortDate, wantedBooks } from "@/lib/rules/philosophy";

export const metadata: Metadata = { title: "Bookshelf" };

function BookRow({ book, index, lines, children }: { book: Row<"books">; index: number; lines: string[]; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-4 border-t border-line py-3 first:border-t-0">
      <Link href={`/philosophy/books/${book.id}`} className="flex min-w-0 flex-1 items-center gap-4">
        <Cover title={book.title} index={index} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-head font-semibold break-words">{book.title}</span>
          {lines.map((line) => <span key={line} className="text-small break-words text-muted">{line}</span>)}
        </span>
      </Link>
      {children}
    </li>
  );
}

export default async function BookshelfPage({ searchParams }: PageProps<"/philosophy/bookshelf">) {
  const [{ new: add }, input] = await Promise.all([searchParams, loadPhilosophy()]);
  const { books, today } = input;
  const shelf = shelfOrder(input);
  const place = (b: Row<"books">) => shelf.indexOf(b);
  const reading = readingBooks(input);
  const wanted = wantedBooks(books);
  const finished = finishedBooks(books);
  return (
    <Page>
      <GoalHeader title="Philosophy" subtitle={count(books.length, "book")} tabs={tabs} actions={<AddBookButton look="icon" asked={add === "book"} />} />
      <Columns>
        {reading.length > 0 && (
          <Column>
            <Card>
              <CardHeader title="Reading" />
              <ul>
                {reading.map((b) => (
                  <BookRow key={b.id} book={b} index={place(b)} lines={[b.author, pageText(currentPage(b.id, input.readingLogs), b.total_pages)].filter(Boolean)}>
                    <Icon name="right" size={16} className="text-muted" />
                  </BookRow>
                ))}
              </ul>
            </Card>
          </Column>
        )}
        <Column>
          <Card>
            <CardHeader title="Want to read">
              {wanted.length > 1 && <ReorderButton books={wanted.map((b) => ({ id: b.id, title: b.title }))} />}
            </CardHeader>
            {wanted.length === 0 ? <p className="text-muted">Your list is empty. Add the book you want to read next.</p> : (
              <ul>
                {wanted.map((b, i) => (
                  <BookRow key={b.id} book={b} index={place(b)}
                    lines={[b.author || (b.url ? "" : "Choose an edition you like"), i === 0 ? "Next on the list" : ""].filter(Boolean)}>
                    <StartBookButton book={startable(b)} alsoReading={reading[0]?.title} />
                  </BookRow>
                ))}
              </ul>
            )}
            <AddBookButton look="wide" />
          </Card>
        </Column>
        {finished.length > 0 && (
          <Column>
            <Card>
              <CardHeader title="Finished" />
              <ul>
                {finished.map((b) => {
                  const ideas = input.ideaCards.filter((c) => c.book_id === b.id).length;
                  const when = b.finished_on ? `Finished ${shortDate(b.finished_on, today)}` : "Finished";
                  const answered = input.responses.some((r) => r.book_id === b.id && r.finished_at);
                  return (
                    <BookRow key={b.id} book={b} index={place(b)} lines={[b.author, ideas ? `${when}, ${count(ideas, "idea")}` : when].filter(Boolean)}>
                      <Tag color={answered ? "mint" : "plain"}>{answered ? "Response done" : "One page to write"}</Tag>
                    </BookRow>
                  );
                })}
              </ul>
            </Card>
          </Column>
        )}
      </Columns>
    </Page>
  );
}
