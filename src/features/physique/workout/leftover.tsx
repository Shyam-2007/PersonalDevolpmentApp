"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { saveWorkout } from "./actions";
import { toInput } from "./store";
import { draftPrefix, isPending, readDraft } from "./sync";

/** Sends unsaved changes that belong to a workout that has ended since, for example on another device. */
export function LeftoverChanges() {
  const [waiting, setWaiting] = useState(false);
  const router = useRouter();
  useEffect(() => {
    let here = true, busy = false;
    async function send() {
      if (busy) return;
      busy = true;
      let left = false, sent = false;
      try {
        for (const key of Object.keys(localStorage).filter((k) => k.startsWith(draftPrefix))) {
          const text = localStorage.getItem(key);
          const draft = readDraft(text);
          if (draft && isPending(draft.pending)) {
            const result = await saveWorkout(toInput(key.slice(draftPrefix.length), draft.startedAt, draft.pending, Date.now())).catch(() => null);
            if (!result?.ok) { left = true; continue; }
            sent = true;
          }
          if (localStorage.getItem(key) === text) localStorage.removeItem(key);
        }
      } catch { /* The browser has no storage, so there is nothing left over. */ }
      busy = false;
      if (!here) return;
      setWaiting(left);
      if (sent) router.refresh();
    }
    void send();
    const timer = setInterval(send, 15_000);
    window.addEventListener("online", send);
    return () => { here = false; clearInterval(timer); window.removeEventListener("online", send); };
  }, [router]);
  return waiting ? (
    <p role="status" className="rounded-field border-2 border-peach px-3 py-2.5">
      Some sets from your last workout are not saved yet. They are kept on this phone and save when the connection is back.
    </p>
  ) : null;
}
