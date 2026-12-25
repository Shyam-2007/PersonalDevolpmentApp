"use client";

import { Card } from "@/components/ui/card";
import { TickRow } from "@/components/ui/tick-row";
import { setConceptStep } from "./actions";
import { ExternalLink } from "./external-link";

const keep = async () => ({ ok: true as const, data: null });

export type ConceptCardProps = {
  id: string; title: string; place: string;
  resource: { verb: string; title: string; source: string; url: string | null; done: boolean } | null;
  tryThis: { text: string; hint: string; done: boolean } | null;
  answered: boolean; className?: string;
};
/** This week's concept and its three steps. The third ticks itself after "Clear" or "Not yet". */
export function ConceptCard({ id, title, place, resource, tryThis, answered, className }: ConceptCardProps) {
  return (
    <Card className={className}>
      <h2 className="text-head font-semibold break-words">{title}</h2>
      <p className="-mt-2 text-small text-muted">{place}</p>
      <div>
        {resource && (
          <TickRow first done={resource.done} disabled={answered} title={`${resource.verb}: ${resource.title}`}
            detail={resource.url ? `${resource.source}, opens in a new tab` : "No link saved"}
            onToggle={(done) => setConceptStep(id, "resource", done)}
            trailing={resource.url && <ExternalLink href={resource.url} look="icon" label={`Open ${resource.title} in a new tab`} />} />
        )}
        {tryThis && (
          <TickRow first={!resource} done={tryThis.done} disabled={answered} title={`Try: ${tryThis.text}`} detail={tryThis.hint}
            onToggle={(done) => setConceptStep(id, "try", done)} />
        )}
        <TickRow first={!resource && !tryThis} done={answered} disabled title="Explain it back"
          detail={answered || resource === null || resource.done ? "A few sentences" : "A few sentences, once the first step is ticked"} onToggle={keep} />
      </div>
    </Card>
  );
}

/** Shown instead of a new concept when two or more came back. */
export function BlockedCard({ rows, className }: { rows: { id: string; title: string; from: string; done: boolean }[]; className?: string }) {
  const count = rows.length === 2 ? "Two" : String(rows.length);
  return (
    <Card className={className}>
      <h2 className="text-head font-semibold">No new concept this week</h2>
      <p className="text-muted">{rows.every((r) => r.done) ? `${count} ideas came back, and you explained them all.` : `${count} ideas are coming back. Explain those first.`}</p>
      <div>
        {rows.map((r, i) => <TickRow key={r.id} first={i === 0} done={r.done} disabled title={r.title} detail={`From ${r.from}`} onToggle={keep} />)}
      </div>
    </Card>
  );
}
