"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, IconButton } from "./button";
import { Icon } from "./icon";

/**
 * Slides up from the bottom, or a centered box on a laptop. Closes with the X, a tap outside or Escape.
 * If something was typed, it asks before throwing it away. After a successful save, just set open to false.
 */
export function Sheet({ open, onClose, title, children, guard = true }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode;
  /** Set to false for sheets where typing is not work to lose, such as a search box. */
  guard?: boolean;
}) {
  return open ? <OpenSheet onClose={onClose} title={title} guard={guard}>{children}</OpenSheet> : null;
}

function OpenSheet({ onClose, title, children, guard }: { onClose: () => void; title: string; children: ReactNode; guard: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = before; };
  }, []);

  const tryClose = () => (guard && typed.current ? setAsking(true) : onClose());

  return (
    <dialog ref={ref} aria-labelledby={titleId}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); tryClose(); } }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) tryClose(); }}
      onInput={() => { typed.current = true; }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none animate-[sheet-up_.2s_ease-out] overflow-y-auto rounded-t-card bg-card text-text backdrop:bg-black/60 lg:inset-0 lg:m-auto lg:h-fit lg:w-[420px] lg:rounded-card">
      <div className="flex flex-col gap-3.5 px-4 pt-5 pb-[max(28px,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 id={titleId} tabIndex={-1} autoFocus className="text-head font-semibold outline-none">{title}</h2>
          <IconButton label="Close" className="text-muted" onClick={tryClose}><Icon name="close" /></IconButton>
        </div>
        {asking && (
          <div role="alertdialog" aria-label="Throw away what you typed?" className="flex flex-col gap-3 rounded-field border-2 border-peach p-4">
            <p className="font-semibold">Throw away what you typed?</p>
            <div className="flex gap-2">
              <Button variant="primary" className="flex-1" autoFocus onClick={() => setAsking(false)}>Keep editing</Button>
              <Button className="flex-1" onClick={onClose}>Throw away</Button>
            </div>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
