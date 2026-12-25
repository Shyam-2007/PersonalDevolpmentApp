import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { explainMisfit, type Misfit, type PlanInput } from "@/lib/rules/assignments";

/** The warning under the large block. Names every assignment and step that does not fit. */
export function MisfitCard({ plan, misfits }: { plan: PlanInput; misfits: Misfit[] }) {
  if (!misfits.length) return null;
  const total = misfits.reduce((sum, m) => sum + m.minutesOver, 0);
  return (
    <Card className="border-2 border-peach" aria-label="Work that does not fit">
      <div className="flex items-center gap-3">
        <Icon name="warning" size={24} strokeWidth={2} className="text-peach" />
        <h2 className="text-head font-semibold">{total} {total === 1 ? "minute doesn’t" : "minutes don’t"} fit</h2>
      </div>
      {misfits.map((m, i) => {
        const { reason, steps } = explainMisfit(plan, m);
        const href = `/assignments/${m.assignmentId}#steps`;
        return (
          <div key={m.assignmentId} className={`flex flex-col gap-3 ${i ? "border-t border-line pt-3" : ""}`}>
            <div className="flex flex-col gap-1 break-words">
              <p className="text-muted">{reason}</p>
              <p className="text-small text-muted">
                {misfits.length > 1 && `${m.minutesOver} minutes over. `}Doesn’t fit: {steps.map((s) => `${s.title}, ${s.minutes} min`).join("; ")}.
              </p>
            </div>
            <div className="flex gap-2">
              <ButtonLink href={href} className="flex-1 !px-2" aria-label={`Shorten a step of ${m.title}`}>Shorten a step</ButtonLink>
              <ButtonLink href={href} className="flex-1 !px-2" aria-label={`Move a step of ${m.title}`}>Move a step</ButtonLink>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
