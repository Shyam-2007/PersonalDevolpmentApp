"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { Tabs } from "@/components/ui/tabs";
import { useShell } from "./shell";

type Common = { title: string; subtitle?: ReactNode; /** Buttons at the top right. */ actions?: ReactNode };

function Header({ title, subtitle, actions, back, onMenu }: Common & { back?: { href: string; label: string }; onMenu?: () => void }) {
  return (
    <header className="flex items-center justify-between gap-3 pb-1.5">
      <div className="flex min-w-0 items-center gap-3">
        {back && (
          <Link href={back.href} aria-label={back.label} className="flex size-11 shrink-0 items-center justify-center rounded-button bg-card"><Icon name="left" /></Link>
        )}
        <div className="min-w-0">
          <h1 className="text-title font-semibold break-words">
            {onMenu ? (
              <button type="button" onClick={onMenu} aria-haspopup="dialog" className="relative inline-flex items-center gap-1.5 text-left after:absolute after:-inset-x-1 after:-inset-y-1.5">
                {title}<Icon name="down" className="text-muted" />
              </button>
            ) : title}
          </h1>
          {subtitle && <p className="text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  );
}

/** Title for Home, Assignments and pages with a back button. */
export function PageHeader(props: Common & { back?: { href: string; label: string } }) {
  return <Header {...props} />;
}

/** Title and tabs for Honors Club, AI and Philosophy. Tapping the title opens the Goals sheet. */
export function GoalHeader({ tabs, ...props }: Common & { tabs: { href: string; title: string }[] }) {
  const { openGoals } = useShell();
  return (<><Header {...props} onMenu={openGoals} /><Tabs tabs={tabs} label={`${props.title} pages`} /></>);
}

const otherPages = [
  { href: "/", title: "Home" }, { href: "/assignments", title: "Classes" }, { href: "/honors", title: "Honors Club" },
  { href: "/ai", title: "AI" }, { href: "/philosophy", title: "Philosophy" },
];
export const physiqueTabs = [
  { href: "/physique", title: "Today" }, { href: "/physique/food", title: "Food" },
  { href: "/physique/workout", title: "Workout" }, { href: "/physique/check-in", title: "Check-in" },
];
/** Title for Physique screens. Tapping it lists the other pages. On a laptop the four screens are tabs. */
export function PhysiqueHeader(props: Common) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Header {...props} onMenu={() => setOpen(true)} />
      <div className="hidden lg:block"><Tabs tabs={physiqueTabs} label="Physique pages" /></div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Go to">
        <div className="flex flex-col">
          {otherPages.map((p) => (
            <Link key={p.href} href={p.href} onClick={() => setOpen(false)}
              className="flex min-h-14 items-center justify-between border-t border-line font-medium first:border-t-0">
              {p.title}<Icon name="right" size={16} className="text-muted" />
            </Link>
          ))}
        </div>
      </Sheet>
    </>
  );
}
