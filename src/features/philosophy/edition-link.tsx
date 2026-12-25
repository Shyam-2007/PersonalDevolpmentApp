import { Icon } from "@/components/ui/icon";
import { linkLabel, webLink } from "@/lib/rules/philosophy";

/** Opens the book's web page in a new tab. The app keeps only the link, never the text. */
export function EditionLink({ url }: { url: string | null }) {
  const safe = webLink(url);
  if (!safe) return null;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-button bg-input px-[18px] font-semibold">
      {linkLabel(safe)}<Icon name="external" size={18} strokeWidth={2} /><span className="sr-only">(new tab)</span>
    </a>
  );
}
