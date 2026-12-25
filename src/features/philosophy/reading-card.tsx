import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Cover } from "./cover";
import { NewIdeaButton, type IdeaBooks } from "./idea-form";
import { LogPageButton, type LogBook } from "./page-box";

export type OpenBook = LogBook & { author: string; shelfIndex: number; progress: string; /** False when the block at the top already has its page box. */ canLog: boolean };

/** The open book, or one row each when there are more. */
export function ReadingCard({ books, ideas, askedId }: { books: OpenBook[]; ideas: IdeaBooks; /** The book whose page box the address asks for. */ askedId: string | null }) {
  const one = books.length === 1;
  return (
    <Card>
      <CardHeader title="Reading now" href={one ? `/philosophy/books/${books[0].id}` : undefined} linkLabel={one ? `Open ${books[0].title}` : undefined} />
      {books.map((b, i) => {
        const title = <span className="min-w-0 text-[20px] leading-[1.35] font-semibold break-words">{b.title}</span>;
        return (
          <div key={b.id} className={`flex flex-col gap-3 ${i ? "border-t border-line pt-3" : ""}`}>
            <div className="flex items-center gap-4">
              <Cover title={b.title} index={b.shelfIndex} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {one ? title : (
                  <Link href={`/philosophy/books/${b.id}`} className="-my-2 flex min-h-11 items-center justify-between gap-2">{title}<Icon name="right" size={16} className="text-muted" /></Link>
                )}
                {b.author && <span className="text-small break-words text-muted">{b.author}</span>}
                <ProgressBar value={b.page} max={b.total ?? 0} label={`${b.title}, pages read`} />
                <span className="text-small text-muted">{b.progress}</span>
              </div>
            </div>
            {b.canLog && <LogPageButton key={b.page} book={b} asked={b.id === askedId} label={one ? undefined : `Log my page in ${b.title}`} />}
          </div>
        );
      })}
      <NewIdeaButton look="quiet" from={ideas} />
    </Card>
  );
}
