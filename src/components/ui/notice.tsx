"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type Notice = { text: string; undo?: () => void };
const Context = createContext<(notice: Notice) => void>(() => {});

/** `const notify = useNotice(); notify({ text: "Added 8 oz", undo: () => … })` shows a short message above the bottom bar. */
export const useNotice = () => useContext(Context);

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const show = useCallback((n: Notice) => setNotice({ ...n }), []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <Context value={show}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-[calc(104px+env(safe-area-inset-bottom))] z-40 flex justify-center lg:bottom-6">
        {notice && (
          <div className="pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-button bg-text px-4 py-1 text-on-pastel shadow-lg">
            <span>{notice.text}</span>
            {notice.undo && (
              <button type="button" className="-mr-2 min-h-11 px-3 font-semibold underline"
                onClick={() => { notice.undo?.(); setNotice(null); }}>Undo</button>
            )}
          </div>
        )}
      </div>
    </Context>
  );
}
