const colors = ["peach", "yellow", "blue", "lilac"] as const;

/** A plain colored tile with the title. `index` is the book's place on the shelf. */
export function Cover({ title, index }: { title: string; index: number }) {
  return (
    <span aria-hidden="true" className="flex h-24 w-[76px] shrink-0 items-end overflow-hidden rounded-button py-2.5 pr-1 pl-[9px] text-[11px] leading-[1.15] font-semibold text-on-pastel"
      style={{ background: `var(--color-${colors[index % colors.length]})` }}>
      <span className="line-clamp-6 min-w-0 break-words hyphens-auto">{title}</span>
    </span>
  );
}
