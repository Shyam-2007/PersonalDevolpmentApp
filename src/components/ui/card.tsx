import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Icon } from "./icon";

export type Pastel = "peach" | "lilac" | "mint" | "yellow" | "blue";

/** Dark block. */
export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={`flex min-w-0 flex-col gap-3 rounded-card bg-card p-5 ${className}`} {...props} />;
}

/** Large pastel block for the most important thing on the screen. Use text-on-pastel-muted for secondary text inside. */
export function PastelCard({ color, className = "", style, ...props }: ComponentProps<"section"> & { color: Pastel }) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-1.5 rounded-card p-5 text-on-pastel ${className}`}
      style={{ background: `var(--color-${color})`, "--block": `var(--color-${color})`, ...style } as CSSProperties}
      {...props}
    />
  );
}

/** Card title, with an optional arrow link at the end. */
export function CardHeader({ title, href, linkLabel, children }: {
  title: ReactNode; href?: string; linkLabel?: string; children?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-head font-semibold">{title}</h2>
      {children}
      {href && (
        <Link href={href} aria-label={linkLabel ?? `Open ${typeof title === "string" ? title : ""}`}
          className="-my-3 -mr-3 flex size-11 shrink-0 items-center justify-center opacity-70">
          <Icon name="right" size={18} />
        </Link>
      )}
    </div>
  );
}

/** A block with no data yet: says what to do first, with a button to do it. */
export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Card>
      <h2 className="text-head font-semibold">{title}</h2>
      <p className="text-muted">{text}</p>
      {children}
    </Card>
  );
}

/** Card-shaped loading block. */
export function Skeleton({ className = "h-40" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-card bg-card ${className}`} />;
}
