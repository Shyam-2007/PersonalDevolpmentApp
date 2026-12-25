"use client";

import { useState } from "react";
import { daysBetween, mediumDate, monthDayShort } from "@/lib/dates";

export type WeightPoint = { date: string; average: number | null; weight: number | null };

const W = 300;
const H = 120;

/** Line: 7-day average. Dots: single weigh-ins. Slide or use the arrow keys to read exact values. */
export function WeightChart({ points, summary }: { points: WeightPoint[]; summary: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const values = points.flatMap((p) => [p.average, p.weight]).filter((v): v is number => v !== null);
  const step = [2, 4, 5, 10, 20, 50].find((s) => Math.ceil(Math.max(...values) / s) - Math.floor(Math.min(...values) / s) <= 2) ?? 100;
  const low = Math.floor(Math.min(...values) / step) * step;
  const high = Math.max(low + step * 2, Math.ceil(Math.max(...values) / step) * step);
  const span = Math.max(1, daysBetween(points[0].date, points[points.length - 1].date));
  const x = (i: number) => 4 + (points.length === 1 ? 0.5 : daysBetween(points[0].date, points[i].date) / span) * (W - 8);
  const y = (v: number) => ((high - v) / (high - low)) * H;
  let pen = false;
  const line = points.map((p, i) => {
    if (p.average === null) { pen = false; return ""; }
    const command = `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(p.average).toFixed(1)}`;
    pen = true;
    return command;
  }).join("");
  const last = points.findLastIndex((p) => p.average !== null);
  const shown = picked ?? last;
  const p = points[shown];
  const reading = p && `${mediumDate(p.date)}: ${p.average === null ? "no average" : `average ${p.average.toFixed(1)} lb`}${p.weight === null ? "" : `, weighed ${p.weight.toFixed(1)} lb`}`;
  const middle = Math.floor((points.length - 1) / 2);
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="sr-only">{summary}</figcaption>
      <div className="flex gap-3">
        <div className="relative flex-1" style={{ height: H }}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {[high, (high + low) / 2, low].map((v) => <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="var(--color-track)" vectorEffect="non-scaling-stroke" />)}
            <path d={line} fill="none" stroke="var(--color-peach)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {points.map((q, i) => q.weight !== null && (
            <span key={q.date} aria-hidden="true" className="absolute size-1 -translate-1/2 rounded-full bg-peach/50" style={{ left: `${(x(i) / W) * 100}%`, top: y(q.weight) }} />
          ))}
          {p?.average != null && (
            <span aria-hidden="true" className="absolute size-2.5 -translate-1/2 rounded-full bg-peach" style={{ left: `${(x(shown) / W) * 100}%`, top: y(p.average) }} />
          )}
          <input type="range" min={0} max={points.length - 1} value={shown} onChange={(e) => setPicked(Number(e.target.value))}
            onPointerDown={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              setPicked(Math.round(((e.clientX - box.left) / box.width) * (points.length - 1)));
            }}
            aria-label="Weight on a day" aria-valuetext={reading} className="absolute inset-0 size-full cursor-pointer touch-pan-y opacity-0 focus-visible:opacity-30" />
        </div>
        <div className="relative w-8 text-right text-small text-muted" aria-hidden="true">
          {[high, (high + low) / 2, low].map((v) => <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: y(v) }}>{v}</span>)}
        </div>
      </div>
      <div className="mt-1 flex justify-between pr-11 text-small text-muted" aria-hidden="true">
        {points.length > 2 ? [0, middle, points.length - 1].map((i) => <span key={i}>{monthDayShort(points[i].date)}</span>) : <span>{monthDayShort(points[0].date)}</span>}
      </div>
      <p className="mt-1 flex gap-5 text-small text-muted" aria-hidden={picked !== null}>
        {picked === null ? (
          <>
            <span className="flex items-center gap-2"><span className="h-[3px] w-4 rounded-full bg-peach" />7-day average</span>
            <span className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-peach/50" />Each weigh-in</span>
          </>
        ) : reading}
      </p>
    </figure>
  );
}
