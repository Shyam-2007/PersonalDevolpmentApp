import type { ReactNode } from "react";
import { PastelCard, type Pastel } from "@/components/ui/card";
import type { NextAction } from "@/lib/rules/types";

/** The large block at the top of a goal page. Put the page's buttons or input inside. Mint when nothing is needed. */
export function NextActionCard({ next, color, doneHeading, children }: {
  next: NextAction; color: Pastel; /** Heading when nothing is needed, such as "Honors Club". */ doneHeading: string; children?: ReactNode;
}) {
  return (
    <PastelCard color={next.done ? "mint" : color}>
      <h2 className="text-head font-semibold">{next.done ? doneHeading : "Next"}</h2>
      <p className="text-title leading-[1.15] font-semibold tracking-[-.01em] break-words">{next.title}</p>
      {next.detail && <p className="text-on-pastel-muted">{next.detail}</p>}
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </PastelCard>
  );
}
