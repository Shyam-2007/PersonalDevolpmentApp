"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/db/result";

/**
 * Runs a server action from a form or button.
 * `const { save, saving, error } = useSave();  save(() => saveBook(values), () => setOpen(false))`
 */
export function useSave() {
  const [saving, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function save<T>(action: () => Promise<ActionResult<T>>, onDone?: (data: T) => void) {
    setError(null);
    start(async () => {
      const result = await action().catch(() => ({ ok: false as const, error: "Could not reach the app. Check your connection and try again." }));
      if (result.ok) onDone?.(result.data);
      else setError(result.error);
    });
  }
  return { save, saving, error };
}
