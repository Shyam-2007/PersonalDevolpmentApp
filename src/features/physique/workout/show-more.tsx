"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function ShowMore({ items, step = 10, label }: { items: ReactNode[]; step?: number; label: string }) {
  const [shown, setShown] = useState(step);
  return (
    <>
      <div className="flex flex-col">{items.slice(0, shown)}</div>
      {items.length > shown && <Button aria-label={label} onClick={() => setShown(shown + step)}>Show more</Button>}
    </>
  );
}
