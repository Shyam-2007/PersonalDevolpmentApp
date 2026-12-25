"use client";

import { startTransition, useOptimistic, type ReactNode } from "react";
import type { ActionResult } from "@/lib/db/result";
import { Icon } from "./icon";
import { useNotice } from "./notice";

/** A to-do row. Tapping the box ticks it straight away, and puts it back if saving fails. */
export function TickRow({ done, title, detail, trailing, onToggle, tone = "dark", first = false, disabled = false }: {
  done: boolean; title: string; detail?: ReactNode; trailing?: ReactNode;
  /** A server action that saves the new state and refreshes the page's data. */
  onToggle: (done: boolean) => Promise<ActionResult<unknown>>;
  tone?: "dark" | "pastel"; first?: boolean; disabled?: boolean;
}) {
  const [shown, setShown] = useOptimistic(done);
  const notify = useNotice();
  const pastel = tone === "pastel";
  const toggle = () => startTransition(async () => {
    setShown(!shown);
    const result = await onToggle(!shown).catch(() => ({ ok: false as const, error: "That did not save. Check your connection and try again." }));
    if (!result.ok) notify({ text: result.error });
  });
  const box = shown
    ? pastel ? "border-on-pastel bg-on-pastel text-[var(--block)]" : "border-mint bg-mint text-on-pastel"
    : pastel ? "border-on-pastel" : "border-muted";
  return (
    <div className={`flex min-h-14 items-center gap-3 py-[9px] ${first ? "" : `border-t ${pastel ? "border-on-pastel/15" : "border-line"}`}`}>
      <button type="button" role="checkbox" aria-checked={shown} aria-label={title} disabled={disabled} onClick={toggle}
        className="-m-[9px] flex size-11 shrink-0 items-center justify-center">
        <span className={`flex size-[26px] items-center justify-center rounded-[9px] border-2 ${box}`}>
          {shown && <Icon name="check" size={16} strokeWidth={3} />}
        </span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`font-medium break-words ${shown ? `line-through ${pastel ? "text-on-pastel-muted" : "text-muted"}` : ""}`}>{title}</span>
        {detail && <span className={`text-small ${pastel ? "text-on-pastel-muted" : "text-muted"}`}>{detail}</span>}
      </div>
      {trailing && <span className="shrink-0 font-semibold">{trailing}</span>}
    </div>
  );
}
