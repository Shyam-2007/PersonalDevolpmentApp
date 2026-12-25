import { loadNotes } from "@/features/honors/load-notes";
import { loadHonors } from "@/lib/goals";
import { handoverFile } from "@/lib/rules/honors";

export const dynamic = "force-dynamic";

/** Every handover note as one plain text file. */
export async function GET() {
  const [{ today, events }, notes] = await Promise.all([loadHonors(), loadNotes()]);
  return new Response(handoverFile(notes, events, today), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "content-disposition": `attachment; filename="honors-club-handover-${today}.txt"`,
      "cache-control": "no-store",
    },
  });
}
