import type { ReactNode } from "react";

/** The page's content area. Leaves room for the bottom bar. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-3 px-4 pt-7 pb-[calc(116px+env(safe-area-inset-bottom))] lg:gap-4 lg:px-8 lg:pt-8 lg:pb-10">
      {children}
    </main>
  );
}
/** Blocks in one column on a phone, two from 700 px and three from 1024 px. Put <Column>s inside. */
export function Columns({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 items-start gap-3 min-[700px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">{children}</div>;
}
export function Column({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex min-w-0 flex-col gap-3 lg:gap-4 ${className}`}>{children}</div>;
}
