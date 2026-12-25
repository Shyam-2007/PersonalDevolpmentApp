"use client";

import { useState } from "react";

export type Bar = { key: string; label: string; value: number | null; /** Read aloud and shown when tapped, such as "Monday, 140 min". */ detail: string; /** A dashed line for this bar only, when the limit changes between days. */ limit?: number };

/**
 * Small bar chart. A bar with no value shows a dash, never a zero. Tapping a bar picks it.
 * Give `selected` and `onSelect` to control the picked bar yourself.
 */
export function BarChart({ bars, summary, color, limit, highlight, selected, onSelect, height = 150, showValues = true }: {
  bars: Bar[]; summary: string; color: string; limit?: number; highlight?: string;
  selected?: string; onSelect?: (key: string) => void; height?: number; showValues?: boolean;
}) {
  const [own, setOwn] = useState<string | null>(null);
  const picked = selected ?? own;
  const strong = picked ?? highlight;
  const top = Math.max(1, limit ?? 0, ...bars.flatMap((b) => [b.value ?? 0, b.limit ?? 0]));
  const labelRoom = showValues ? 26 : 8;
  const plot = height - 32 - labelRoom;
  const y = (v: number) => (v / top) * plot;
  const pickedBar = !onSelect && bars.find((b) => b.key === own);
  return (
    <figure className="m-0">
      <figcaption className="sr-only">{summary}</figcaption>
      <div className="relative flex" style={{ height }}>
        <div className="absolute inset-x-0 border-t border-track" style={{ bottom: 32 }} />
        {bars.map((b) => {
          const on = b.key === strong;
          return (
            <button key={b.key} type="button" aria-label={b.detail} aria-pressed={b.key === picked}
              onClick={() => (onSelect ? onSelect(b.key) : setOwn(own === b.key ? null : b.key))}
              className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              {b.limit !== undefined && <span className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted" style={{ bottom: 32 + y(b.limit) }} />}
              {b.value === null ? (
                <span className="mb-1 text-small text-muted">–</span>
              ) : (
                <>
                  {showValues && <span className={`relative z-10 mb-0.5 bg-card px-0.5 text-small ${on ? "font-semibold text-text" : "text-muted"}`}>{b.value}</span>}
                  <span className="w-[62%] max-w-7 rounded-t-[5px]"
                    style={{ height: Math.max(b.value > 0 ? 3 : 0, y(b.value)), background: color, opacity: on ? 1 : 0.5 }} />
                </>
              )}
              <span className={`flex h-8 items-end text-small ${on ? "font-semibold text-text" : "text-muted"}`}>{b.label}</span>
            </button>
          );
        })}
        {limit !== undefined && (
          <div className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted" style={{ bottom: 32 + y(limit) }} />
        )}
      </div>
      {!onSelect && <p aria-live="polite" className="min-h-[18px] text-small text-muted">{pickedBar ? pickedBar.detail : ""}</p>}
    </figure>
  );
}
