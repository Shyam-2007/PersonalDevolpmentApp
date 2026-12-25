import Link from "next/link";
import type { ComponentProps } from "react";

const base =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-button px-[18px] text-center text-body font-semibold transition-opacity active:opacity-80 disabled:opacity-60";
const variants = {
  /** Gray, on dark cards. */
  quiet: "bg-input text-text",
  /** The main button on a dark card. */
  primary: "bg-peach text-on-pastel",
  /** The main button inside a PastelCard. Its text takes the block's color. */
  onPastel: "bg-on-pastel text-[var(--block)]",
  /** The second button inside a PastelCard. */
  outline: "border-[1.5px] border-on-pastel text-on-pastel",
  /** Text only. */
  plain: "bg-transparent px-2 text-text",
} as const;
type Look = { variant?: keyof typeof variants };

export function Button({ variant = "quiet", className = "", type = "button", ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={`${base} ${variants[variant]} ${className}`} {...props} />;
}
export function ButtonLink({ variant = "quiet", className = "", ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={`${base} ${variants[variant]} ${className}`} {...props} />;
}
/** 44px square button with an icon. `label` is read aloud. */
export function IconButton({ label, className = "bg-card text-text", type = "button", ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button type={type} aria-label={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-button disabled:opacity-60 ${className}`} {...props} />
  );
}
