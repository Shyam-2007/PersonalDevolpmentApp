"use client";

/** Pick one from a row of chips. `wrap` breaks onto more lines, `fill` shares the width equally. */
export function FilterChips<T extends string>({ options, value, onChange, label, layout = "scroll" }: {
  options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void; label: string;
  layout?: "scroll" | "wrap" | "fill";
}) {
  return (
    <div role="group" aria-label={label} className={`flex gap-2 ${layout === "wrap" ? "flex-wrap" : layout === "scroll" ? "overflow-x-auto" : ""}`}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`inline-flex min-h-11 items-center justify-center rounded-button px-3.5 text-[14px] whitespace-nowrap ${layout === "fill" ? "flex-1" : "shrink-0"} ${
            o.value === value ? "bg-text font-semibold text-on-pastel" : "bg-input font-medium text-muted"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
