import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Column, Columns, Page } from "@/components/ui/page";
import { ClubForms } from "@/features/honors/club-page";
import { GoalList } from "@/features/honors/goal-list";
import { ReviewForm } from "@/features/honors/review-form";
import { loadHonors } from "@/lib/goals";
import { finishedInWeek, goalChange, inWeek, isFinished, weekToReview, weekWords, withoutGoalNumbers } from "@/lib/rules/honors";

export const metadata: Metadata = { title: "Weekly review" };

export default async function ReviewPage() {
  const { today, goals, tasks, reviews } = await loadHonors();
  const week = weekToReview(reviews, today);
  const review = reviews.find((r) => r.week_start === week);
  const shown = goals.filter((g) => !g.done_at || inWeek(g.done_at, week));
  const older = reviews.filter((r) => r.week_start < week && (isFinished(r) || r.moved || r.stuck || r.hand_off));
  return (
    <Page>
      <ClubForms>
        <PageHeader title="Weekly review" subtitle={weekWords(week)} back={{ href: "/honors", label: "Back to Honors Club" }} />
        <Columns>
          <Column>
            <Card>
              <CardHeader title="This week" />
              <div>
                {shown.length > 0 && <GoalList rows={shown.map((goal) => ({ goal, text: goalChange(goal, reviews, week) }))} />}
                <p className={`flex min-h-14 items-center justify-between gap-3 py-[9px] ${shown.length ? "border-t border-line" : ""}`}>
                  <span className="font-medium">Tasks finished</span><span className="font-semibold">{finishedInWeek(tasks, week)}</span>
                </p>
              </div>
            </Card>
          </Column>
          <Column>
            <ReviewForm key={week} week={week} finished={!!review && isFinished(review)}
              answers={{ moved: withoutGoalNumbers(review?.moved ?? ""), stuck: review?.stuck ?? "", hand_off: review?.hand_off ?? "" }} />
          </Column>
          <Column className="empty:hidden">
            {older.length > 0 && (
              <Card>
                <CardHeader title="Earlier reviews" />
                <div>
                  {older.map((r, i) => (
                    <details key={r.id} className={`group ${i ? "border-t border-line" : ""}`}>
                      <summary className="flex min-h-14 items-center justify-between font-medium">{weekWords(r.week_start)}<Icon name="right" size={16} className="text-muted group-open:rotate-90" /></summary>
                      <div className="flex flex-col gap-3 pb-3">
                        {[["What moved", withoutGoalNumbers(r.moved)], ["What was stuck", r.stuck], ["What to hand off", r.hand_off]].map(([heading, text]) => (
                          <div key={heading}><h3 className="font-semibold">{heading}</h3><p className="break-words whitespace-pre-line text-muted">{text || "Nothing written."}</p></div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </Card>
            )}
          </Column>
        </Columns>
      </ClubForms>
    </Page>
  );
}
