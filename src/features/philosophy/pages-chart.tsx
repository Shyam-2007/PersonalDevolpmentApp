import { Card, CardHeader } from "@/components/ui/card";
import { count, describePages, type DayPages } from "@/lib/rules/philosophy";

const plot = 93; // The tallest bar, in pixels.

/** Pages read on each of the last 7 days. A day with nothing logged shows a dash, never a zero. */
export function PagesCard({ days }: { days: DayPages[] }) {
  const total = days.reduce((sum, d) => sum + (d.pages ?? 0), 0);
  const top = Math.max(1, ...days.map((d) => d.pages ?? 0));
  return (
    <Card>
      <CardHeader title="Pages, last 7 days" />
      {total === 0 ? <p className="text-muted">Save the page you reached, and your week shows up here.</p> : (
        <>
          <figure className="m-0">
            <figcaption className="sr-only">{describePages(days)}</figcaption>
            <div aria-hidden="true" className="flex text-small font-semibold">
              {days.map((d) => (
                <div key={d.date} className="flex h-[150px] min-w-0 flex-1 flex-col items-center">
                  <div className="flex w-full flex-1 flex-col items-center justify-end gap-1.5 border-b border-track">
                    {d.pages === null ? <span className="mb-0.5 font-normal text-muted">–</span> : (
                      <>
                        <span className="leading-none">{d.pages}</span>
                        <span className="w-[62%] max-w-7 rounded-t-[5px] bg-mint" style={{ height: Math.max(3, (d.pages / top) * plot) }} />
                      </>
                    )}
                  </div>
                  <span className="flex h-8 items-center">{d.letter}</span>
                </div>
              ))}
            </div>
          </figure>
          <p className="text-small text-muted">{count(total, "page")} in 7 days. A dash means nothing was logged.</p>
        </>
      )}
    </Card>
  );
}
