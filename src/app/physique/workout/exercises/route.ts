import { loadExercises } from "@/features/physique/workout/data";
import { requireUser } from "@/lib/db/server";

/** The exercise list for the search sheet. The browser keeps it for a day. */
export async function GET() {
  const { db } = await requireUser();
  return Response.json(await loadExercises(db), { headers: { "Cache-Control": "private, max-age=86400" } });
}
