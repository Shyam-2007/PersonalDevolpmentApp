/** value and max in the same unit. `tone="pastel"` is the thick dark bar for pastel blocks. */
export function ProgressBar({ value, max = 1, label, tone = "dark", color, className = "" }: {
  value: number; max?: number; label: string; tone?: "dark" | "pastel"; color?: string; className?: string;
}) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const pastel = tone === "pastel";
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}
      className={`w-full overflow-hidden rounded-full ${pastel ? "h-3 bg-on-pastel/18" : "h-1.5 bg-track"} ${className}`}>
      <div className="h-full rounded-full" style={{ width: `${percent}%`, background: color ?? (pastel ? "var(--color-on-pastel)" : "var(--color-text)") }} />
    </div>
  );
}
