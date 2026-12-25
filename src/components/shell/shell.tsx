"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, Suspense, useContext, useMemo, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { NoticeProvider } from "@/components/ui/notice";
import { GoalsSheet } from "./goals-sheet";
import { LogSheet } from "./log-sheet";

const Context = createContext<{ openGoals: () => void; openLog: () => void }>({ openGoals: () => {}, openLog: () => {} });
/** Opens the Goals sheet or the "Log something" sheet from anywhere. */
export const useShell = () => useContext(Context);

type Item = { href?: string; title: string; icon: IconName; active: boolean; onClick?: () => void };

function BarItem({ href, title, icon, active, onClick }: Item) {
  const look = `flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 text-small font-medium lg:min-h-[60px] lg:w-20 lg:flex-none ${active ? "text-peach" : "text-muted"}`;
  const inside = <><Icon name={icon} size={24} strokeWidth={2} />{title}</>;
  return href
    ? <Link href={href} className={look} aria-current={active ? "page" : undefined}>{inside}</Link>
    : <button type="button" className={look} onClick={onClick} aria-haspopup="dialog">{inside}</button>;
}

const plusLook = "mx-1.5 flex size-14 shrink-0 items-center justify-center rounded-[18px] bg-peach text-on-pastel";
/** Opens the food choices, which live on the Food page. Keeps the day when an earlier one is open. */
function FoodPlus({ onFood }: { onFood: boolean }) {
  const date = useSearchParams().get("date");
  const href = onFood && date ? `/physique/food?date=${encodeURIComponent(date)}&add=1` : "/physique/food?add=1";
  return <Link href={href} aria-label="Add food" className={plusLook}><Icon name="plus" size={26} /></Link>;
}
const goalPaths = ["/honors", "/ai", "/philosophy"];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [sheet, setSheet] = useState<"goals" | "log" | null>(null);
  const value = useMemo(() => ({ openGoals: () => setSheet("goals"), openLog: () => setSheet("log") }), []);
  const within = (root: string) => path === root || path.startsWith(`${root}/`);
  const inPhysique = within("/physique");

  const main: [Item, Item, Item, Item] = [
    { href: "/", title: "Home", icon: "home", active: path === "/" },
    { href: "/physique", title: "Physique", icon: "dumbbell", active: inPhysique },
    { href: "/assignments", title: "Classes", icon: "book", active: within("/assignments") },
    { title: "Goals", icon: "flag", active: goalPaths.some(within), onClick: value.openGoals },
  ];
  const physique: [Item, Item, Item, Item] = [
    { href: "/physique", title: "Today", icon: "home", active: path === "/physique" },
    { href: "/physique/food", title: "Food", icon: "food", active: within("/physique/food") },
    { href: "/physique/workout", title: "Workout", icon: "dumbbell", active: within("/physique/workout") },
    { href: "/physique/check-in", title: "Check-in", icon: "clipboard", active: within("/physique/check-in") },
  ];
  const foodPlus = <Suspense fallback={<span className={plusLook} />}><FoodPlus onFood={within("/physique/food")} /></Suspense>;
  const logPlus = <button type="button" aria-label="Log something" aria-haspopup="dialog" onClick={value.openLog} className={plusLook}><Icon name="plus" size={26} /></button>;
  const bar = (items: [Item, Item, Item, Item], plus: ReactNode, name: string, look: string) => (
    <nav aria-label={name}
      className={`fixed inset-x-0 bottom-0 z-30 items-center rounded-t-card bg-card px-2 pt-2.5 pb-[max(18px,env(safe-area-inset-bottom))] lg:inset-y-0 lg:right-auto lg:w-24 lg:flex-col lg:gap-3.5 lg:rounded-t-none lg:rounded-r-card lg:px-0 lg:py-7 ${look}`}>
      <BarItem {...items[0]} /><BarItem {...items[1]} />{plus}<BarItem {...items[2]} /><BarItem {...items[3]} />
    </nav>
  );

  return (
    <Context value={value}>
      <NoticeProvider>
        <div className="lg:pl-24">{children}</div>
        {inPhysique && bar(physique, foodPlus, "Physique", "flex lg:hidden")}
        {bar(main, inPhysique ? foodPlus : logPlus, "Main", inPhysique ? "hidden lg:flex" : "flex")}
        <GoalsSheet open={sheet === "goals"} onClose={() => setSheet(null)} />
        <LogSheet open={sheet === "log"} onClose={() => setSheet(null)} />
      </NoticeProvider>
    </Context>
  );
}
