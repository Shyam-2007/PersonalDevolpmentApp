import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

const looks = {
  quiet: "min-h-11 rounded-button bg-input px-[18px] font-semibold text-text",
  onPastel: "min-h-11 rounded-button bg-on-pastel px-[18px] font-semibold text-[var(--block)]",
  icon: "-my-3 -mr-3 size-11 text-muted",
};
/** Opens another site in a new tab. Pass only links that went through safeUrl(). */
export function ExternalLink({ href, look, label, children }: { href: string; look: keyof typeof looks; label?: string; children?: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={`${look === "icon" ? "flex" : "inline-flex"} items-center justify-center gap-1.5 text-center ${looks[look]}`}>
      {children}<Icon name="external" size={look === "icon" ? 20 : 18} strokeWidth={2} />
    </a>
  );
}
