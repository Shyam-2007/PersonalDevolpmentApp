import type { Metadata } from "next";
import { WeekRow } from "@/components/goals/week-row";
import { GoalHeader } from "@/components/shell/page-header";
import { Column, Columns, Page } from "@/components/ui/page";
import { NextBlock } from "@/features/philosophy/next-block";
import { PagesCard } from "@/features/philosophy/pages-chart";
import { PracticeCard } from "@/features/philosophy/practice-card";
import { ReadingCard } from "@/features/philosophy/reading-card";
import { ideaBooks, logBook, progressText, startable, tabs } from "@/features/philosophy/view";
import { longDate } from "@/lib/dates";
import { loadPhilosophy, loadWeek } from "@/lib/goals";
import { booksToAnswer, openPractice, pagesPerDay, readingBooks, shelfOrder, summarizePhilosophy, wantedBooks } from "@/lib/rules/philosophy";

export const metadata: Metadata = { title: "Philosophy" };

export default async function PhilosophyPage({ searchParams }: PageProps<"/philosophy">) {
  const [{ log, note }, input, { week, settings }] = await Promise.all([searchParams, loadPhilosophy(), loadWeek()]);
  const { today } = input;
  const { next } = summarizePhilosophy(input);
  const reading = readingBooks(input);
  const shelf = shelfOrder(input);
  const wanted = wantedBooks(input.books)[0];
  const practice = openPractice(input);
  const heavy = week.mode === "heavy";
  // The log sheet still works after today's reading is saved. The page box is then in the "Reading now" block.
  const askedPages = log === "pages";
  const pageAtTop = next.key === "read" ? reading[0]?.id : null;

  // On a phone the columns dissolve into one list, in the order given by each block.
  const column = "max-[699px]:contents";
  return (
    <Page>
      <GoalHeader title="Philosophy" subtitle={longDate(today)} tabs={tabs} />
      <Columns>
        <Column className={column}>
          <div className="max-[699px]:order-1">
            <NextBlock next={next} heavy={heavy} log={askedPages} note={note === "practice"} practice={practice}
              reading={reading[0] ? logBook(reading[0], input) : null} wanted={wanted ? startable(wanted) : null}
              justFinished={booksToAnswer(input).find((b) => b.finished_on === today) ?? null} />
          </div>
          <div className="max-[699px]:order-5">
            <WeekRow week={week} settings={settings}
              detail={heavy ? `${week.heavyDailyMinutes} min of reading a day is enough` : `About ${week.philosophyMinutes} min for reading, ${settings.pages_per_day} pages a day`} />
          </div>
        </Column>
        <Column className={column}>
          {reading.length > 0 && (
            <div className="max-[699px]:order-2">
              <ReadingCard ideas={ideaBooks(input)} askedId={askedPages && !pageAtTop ? reading[0].id : null} books={reading.map((b) => ({
                ...logBook(b, input), author: b.author, shelfIndex: shelf.indexOf(b), progress: progressText(b, input), canLog: b.id !== pageAtTop,
              }))} />
            </div>
          )}
          <div className="max-[699px]:order-4"><PagesCard days={pagesPerDay(input.readingLogs, today)} /></div>
        </Column>
        <Column className={column}>
          <div className="max-[699px]:order-3">
            <PracticeCard practice={practice} offerNote={next.key !== "practice-note"}
              bookTitle={input.books.find((b) => b.id === practice?.card.book_id)?.title ?? null} />
          </div>
        </Column>
      </Columns>
    </Page>
  );
}
