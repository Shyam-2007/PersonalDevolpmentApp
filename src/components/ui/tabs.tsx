"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A row of tabs under the title. Each tab has its own address. */
export function Tabs({ tabs, label }: { tabs: { href: string; title: string }[]; label: string }) {
  const path = usePathname();
  const active = tabs.filter((t) => path === t.href || path.startsWith(`${t.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav aria-label={label} className="flex gap-0.5 overflow-x-auto rounded-[18px] bg-card p-1 lg:w-max">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t === active ? "page" : undefined}
          className={`flex min-h-11 flex-[1_0_auto] items-center justify-center rounded-button px-1.5 text-[13.5px] lg:px-[18px] lg:text-body ${
            t === active ? "bg-input font-semibold text-text" : "font-medium text-muted"}`}>
          {t.title}
        </Link>
      ))}
    </nav>
  );
}
