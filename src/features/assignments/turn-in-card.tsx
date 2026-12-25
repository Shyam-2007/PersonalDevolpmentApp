"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-error";
import { useSave } from "@/components/ui/use-save";
import { notTurnedInYet } from "./actions";
import { useFinish } from "./use-finish";

/** Asks about one past-due assignment at a time. */
export function TurnInCard({ id, title, detail, count, className = "" }: { id: string; title: string; detail: string; count: number; className?: string }) {
  const { save, saving, error } = useSave();
  const finish = useFinish();
  const busy = saving || finish.saving;
  return (
    <Card className={className}>
      <CardHeader title="Did you turn this in?">{count > 1 && <span className="text-small text-muted">1 of {count}</span>}</CardHeader>
      <div className="flex min-w-0 flex-col gap-0.5">
        <Link href={`/assignments/${id}`} className="font-medium break-words">{title}</Link>
        <span className="text-small text-muted">{detail}</span>
      </div>
      <FormError>{error ?? finish.error}</FormError>
      <div className="flex gap-2">
        <Button className="flex-1" disabled={busy} onClick={() => finish.run(id, true)}>Yes, it’s in</Button>
        <Button className="flex-1" disabled={busy} onClick={() => save(() => notTurnedInYet(id))}>Not yet</Button>
      </div>
    </Card>
  );
}
