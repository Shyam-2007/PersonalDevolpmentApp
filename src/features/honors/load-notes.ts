import "server-only";
import { must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";

/** Handover notes, newest first. */
export async function loadNotes() {
  const { db } = await requireUser();
  return db.from("club_handover_notes").select("*").order("created_at", { ascending: false }).order("id").then(must);
}
