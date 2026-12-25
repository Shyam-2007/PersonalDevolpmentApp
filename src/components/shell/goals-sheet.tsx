"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton, type Pastel } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import type { GoalSummaries } from "@/lib/goals";
import { getGoalSummaries } from "@/lib/goals/actions";

const goals: { key: keyof GoalSummaries; title: string; href: string; color: Pastel }[] = [
  { key: "honors", title: "Honors Club", href: "/honors", color: "lilac" },
  { key: "ai", title: "AI", href: "/ai", color: "blue" },
  { key: "philosophy", title: "Philosophy", href: "/philosophy", color: "mint" },
];

export function GoalsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title="Goals"><GoalList onClose={onClose} /></Sheet>;
}

function GoalList({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<GoalSummaries | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    getGoalSummaries().then((r) => (r.ok ? setData(r.data) : setFailed(true)), () => setFailed(true));
  }, []);
  useEffect(load, [load]);
  if (failed) {
    return (
      <>
        <FormError>Could not load your next actions.</FormError>
        <Button onClick={() => { setFailed(false); load(); }}>Try again</Button>
        {goals.map((g) => <Link key={g.key} href={g.href} onClick={onClose} className="flex min-h-11 items-center font-semibold">{g.title}</Link>)}
      </>
    );
  }
  return goals.map((g) => data ? (
    <Link key={g.key} href={g.href} onClick={onClose} className="flex items-center gap-3 rounded-card px-[18px] py-4 text-on-pastel"
      style={{ background: `var(--color-${g.color})` }}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-small text-on-pastel-muted">{g.title}</span>
        <span className="text-head font-semibold">{data[g.key].next.title}</span>
        {data[g.key].progress && <span className="text-small text-on-pastel-muted">{data[g.key].progress!.text}</span>}
      </span>
      <Icon name="right" size={18} />
    </Link>
  ) : <Skeleton key={g.key} className="h-[94px] !bg-input" />);
}
