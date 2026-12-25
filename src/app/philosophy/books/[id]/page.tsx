import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader, PastelCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Column, Columns, Page } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress-bar";
import { EditBookButton } from "@/features/philosophy/book-form";
import { EditionLink } from "@/features/philosophy/edition-link";
import { NewIdeaButton } from "@/features/philosophy/idea-form";
import { LogPageButton } from "@/features/philosophy/page-box";
import { ResponseForm } from "@/features/philosophy/response-form";
import { StartBookButton } from "@/features/philosophy/start-book";
import { ideaBooks, logBook, startable } from "@/features/philosophy/view";
import { monthDay } from "@/lib/dates";
import { loadPhilosophy } from "@/lib/goals";
import { bareQuote, currentPage, finishedText, finishEstimate, readingBooks, shortDate, wantedBooks, webLink } from "@/lib/rules/philosophy";

export const metadata: Metadata = { title: "Book" };

export default async function BookPage({ params }: PageProps<"/philosophy/books/[id]">) {
  const [{ id }, input] = await Promise.all([params, loadPhilosophy()]);
  const book = input.books.find((b) => b.id === id);
  if (!book) notFound();
  const { today } = input;
  const page = currentPage(id, input.readingLogs);
  const total = book.total_pages;
  const response = input.responses.find((r) => r.book_id === id);
  const ideas = input.ideaCards.filter((c) => c.book_id === id);
  const estimate = book.status === "reading" ? finishEstimate(book, input.readingLogs, today) : null;
  const act = "text-title leading-[1.15] font-semibold tracking-[-.01em]";
  const muted = "text-on-pastel-muted";
  const facts = [
    book.started_on && ["Started", shortDate(book.started_on, today)],
    book.finished_on && ["Finished", shortDate(book.finished_on, today)],
    total && ["Pages", book.status === "reading" ? `${page} of ${total}` : String(total)],
  ].filter((f): f is string[] => Boolean(f));

  return (
    <Page>
      <PageHeader title={book.title} subtitle={book.author} back={{ href: "/philosophy/bookshelf", label: "Back to the bookshelf" }}
        actions={<EditBookButton book={{ id, title: book.title, author: book.author, total, url: book.url, finished: book.status === "finished", page }} />} />
      <Columns>
        <Column>
          {book.status === "finished" ? (
            <PastelCard color="mint">
              <h2 className="text-head font-semibold">{book.finished_on ? `Finished ${monthDay(book.finished_on)}` : "Finished"}</h2>
              <p className={act}>{response?.finished_at ? "Your one page is done" : "Write your one page"}</p>
              <p className={muted}>{response?.finished_at ? finishedText(book) : "Three short parts. About 300 words, and less is fine."}</p>
            </PastelCard>
          ) : book.status === "reading" ? (
            <PastelCard color="mint">
              <h2 className="text-head font-semibold">Reading now</h2>
              <p className={act}>{total ? `Page ${page} of ${total}` : `Page ${page}`}</p>
              <ProgressBar tone="pastel" value={page} max={total ?? 0} label="Pages read" className="mt-1" />
              {estimate && <p className={`mt-1 ${muted}`}>At this pace, done around {shortDate(estimate, today)}.</p>}
              <div className="mt-3 flex"><LogPageButton key={page} variant="onPastel" book={logBook(book, input)} /></div>
            </PastelCard>
          ) : (
            <PastelCard color="mint">
              <h2 className="text-head font-semibold">Want to read</h2>
              <p className={act}>{wantedBooks(input.books)[0] === book ? "Next on the list" : "On your list"}</p>
              <div className="mt-3 flex"><StartBookButton variant="onPastel" label="Start reading" book={startable(book)} alsoReading={readingBooks(input)[0]?.title} /></div>
            </PastelCard>
          )}
          {book.status === "finished" && (
            <ResponseForm bookId={id} author={book.author} finished={Boolean(response?.finished_at)}
              initial={{ claim: response?.claim ?? "", argument: response?.argument ?? "", best_reply: response?.best_reply ?? "" }} />
          )}
        </Column>
        <Column>
          <Card>
            <CardHeader title="Ideas from this book" />
            {ideas.length === 0 ? (
              <>
                <p className="text-muted">When a line stops you, save it here with what it means to you.</p>
                <NewIdeaButton look="quiet" from={ideaBooks(input, book)} />
              </>
            ) : (
              <ul>
                {ideas.slice(0, 2).map((c) => (
                  <IdeaRow key={c.id} href={`/philosophy/ideas?book=${id}#idea-${c.id}`} title={bareQuote(c.quote) || c.meaning}
                    detail={c.page ? `Page ${c.page}, ${c.stance}` : `${c.stance[0].toUpperCase()}${c.stance.slice(1)}`} />
                ))}
                {ideas.length > 2 && <IdeaRow href={`/philosophy/ideas?book=${id}`} title={`See all ${ideas.length}`} />}
              </ul>
            )}
          </Card>
        </Column>
        {(facts.length > 0 || webLink(book.url)) && (
          <Column>
            <Card>
              <CardHeader title="Reading" />
              {facts.length > 0 && (
                <dl>
                  {facts.map(([name, value]) => (
                    <div key={name} className="flex min-h-14 items-center justify-between gap-3 border-t border-line py-[9px] first:border-t-0">
                      <dt className="font-medium">{name}</dt><dd className="font-semibold whitespace-nowrap">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <EditionLink url={book.url} />
            </Card>
          </Column>
        )}
      </Columns>
    </Page>
  );
}

function IdeaRow({ href, title, detail }: { href: string; title: string; detail?: string }) {
  return (
    <li className="border-t border-line first:border-t-0">
      <Link href={href} className="flex min-h-14 items-center gap-3 py-[9px]">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-medium break-words">{title}</span>
          {detail && <span className="text-small text-muted">{detail}</span>}
        </span>
        <Icon name="right" size={16} className="text-muted" />
      </Link>
    </li>
  );
}
