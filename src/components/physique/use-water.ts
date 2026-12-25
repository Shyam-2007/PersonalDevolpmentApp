"use client";

import { useRef, useState } from "react";
import { useNotice } from "@/components/ui/notice";
import { addWater, removeWater } from "@/lib/physique/actions";

const failed = "That did not save. Check your connection and try again.";

/** Shows the new amount straight away, saves it, and offers undo. `ounces` is the saved amount from the server. */
export function useWater(ounces: number) {
  const notify = useNotice();
  const [waiting, setWaiting] = useState(0);
  const queue = useRef(Promise.resolve());
  const run = (change: number, work: () => Promise<string | null>) => {
    setWaiting((w) => w + change);
    // One at a time, so quick taps all count.
    queue.current = queue.current.then(async () => {
      const error = await work().catch(() => failed);
      setWaiting((w) => w - change);
      if (error) notify({ text: error });
    });
  };
  function add(amount = 8) {
    run(amount, async () => {
      const result = await addWater(amount);
      if (!result.ok) return result.error;
      notify({ text: `Added ${amount} oz`, undo: () => run(-amount, async () => {
        const undone = await removeWater(result.data);
        return undone.ok ? null : undone.error;
      }) });
      return null;
    });
  }
  return { shown: Math.max(0, ounces + waiting), add };
}

export const waterLeft = (ounces: number, target: number) => {
  const left = Math.round(target - ounces);
  return left > 0 ? `${left} oz to go` : "Goal reached";
};
