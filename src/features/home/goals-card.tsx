import Link from "next/link";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { GoalSummaries } from "@/lib/goals";

const goals = [
  { key: "honors", title: "Honors Club", href: "/honors" },
  { key: "ai", title: "AI", href: "/ai" },
  { key: "philosophy", title: "Philosophy", href: "/philosophy" },
] as const;

export function GoalsCard({ summaries }: { summaries: GoalSummaries }) {
  return (
    <Card className="!gap-1">
      <h2 className="pb-2 text-head font-semibold">Next for your goals</h2>
      {goals.map(({ key, title, href }) => {
        const { next, progress } = summaries[key];
        return (
          <Link key={key} href={href} className="flex flex-col gap-1 border-t border-line py-4 last:pb-0">
            <span className="text-small text-muted">{title}</span>
            <span className="font-semibold break-words">{next.title}</span>
            {progress && (
              <span className="mt-1 flex items-center gap-2.5">
                <ProgressBar value={progress.value} label={`${title} progress`} className="flex-1" />
                <span className="shrink-0 text-small text-muted">{progress.text}</span>
              </span>
            )}
          </Link>
        );
      })}
    </Card>
  );
}
