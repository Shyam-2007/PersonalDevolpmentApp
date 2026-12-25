"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import { checkCanvasNow } from "./actions";

const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

function useCanvasCheck() {
  const { save, saving, error } = useSave();
  const notify = useNotice();
  const run = () => save(checkCanvasNow, (r) => {
    if (r.status === "not-connected") notify({ text: "Canvas is not connected yet." });
    else if (r.status === "failed") notify({ text: "Couldn’t reach Canvas. Your steps are safe." });
    else if (r.status === "done") {
      const news = [r.added && some(r.added, "new assignment"), r.changed && `${r.changed} changed`, r.tooOld && `${r.tooOld} old left out`,
        r.unreadable && `${r.unreadable} could not be read`].filter(Boolean).join(", ");
      notify({ text: news ? `Canvas checked: ${news}.` : "Canvas checked. Nothing new." });
    }
  });
  return { run, saving, error };
}

/** Title, when Canvas last worked, and the button that checks it now. Also checks by itself when `checkOnOpen` is set. */
export function CanvasHeader({ status, checkOnOpen }: { status: string; checkOnOpen: boolean }) {
  const { run, saving, error } = useCanvasCheck();
  const router = useRouter();
  const started = useRef(false);
  const [checking, setChecking] = useState(checkOnOpen);
  useEffect(() => {
    if (!checkOnOpen || started.current) return;
    started.current = true;
    fetch("/assignments/check", { method: "POST" })
      .then(() => router.refresh(), () => {})
      .finally(() => setChecking(false));
  }, [checkOnOpen, router]);
  const busy = saving || checking;
  return (
    <>
      <PageHeader title="Assignments" subtitle={<span role="status">{busy ? "Checking Canvas" : status}</span>}
        actions={<IconButton label="Check Canvas now" onClick={run} disabled={busy}><Icon name="refresh" strokeWidth={2} /></IconButton>} />
      <FormError>{error}</FormError>
    </>
  );
}

export function CanvasFailed({ savedWhen }: { savedWhen: string | null }) {
  const { run, saving, error } = useCanvasCheck();
  return (
    <Card className="!gap-2">
      <h2 className="text-head font-semibold">Couldn’t reach Canvas</h2>
      <p className="text-muted">{savedWhen ? `Showing what was saved ${savedWhen}.` : "It has not worked yet."} Your steps are safe.</p>
      <FormError>{error}</FormError>
      <Button onClick={run} disabled={saving}><Icon name="refresh" size={18} strokeWidth={2} />{saving ? "Checking" : "Try again"}</Button>
    </Card>
  );
}
