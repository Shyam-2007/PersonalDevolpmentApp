"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";

// Each page opens its own form when it sees these addresses.
const choices: { title: string; icon: IconName; href: string }[] = [
  { title: "Food", icon: "food", href: "/physique/food?add=1" },
  { title: "Water", icon: "water", href: "/physique?log=water" },
  { title: "Workout", icon: "dumbbell", href: "/physique/workout" },
  { title: "Weight", icon: "scale", href: "/physique?log=weight" },
  { title: "Sleep", icon: "moon", href: "/?log=sleep" },
  { title: "Class step", icon: "tick", href: "/assignments#today" },
  { title: "Pages read", icon: "book", href: "/philosophy?log=pages" },
  { title: "Idea", icon: "bulb", href: "/philosophy/ideas?new=idea" },
  { title: "Club task", icon: "people", href: "/honors/board?new=task" },
];

export function LogSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Log something">
      <div className="grid grid-cols-3 gap-2.5">
        {choices.map((c) => (
          <Link key={c.title} href={c.href} onClick={onClose}
            className="flex min-h-[84px] flex-col items-center justify-center gap-2.5 rounded-[20px] bg-input text-center font-medium">
            <Icon name={c.icon} size={24} strokeWidth={2} />{c.title}
          </Link>
        ))}
      </div>
    </Sheet>
  );
}
