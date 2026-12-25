import "server-only";
import { cache } from "react";
import { must } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";

export { loadPlan as loadClasswork } from "@/lib/plan";

export const loadCanvasTimes = cache(async () => {
  const { db } = await requireUser();
  return db.from("study_settings").select("last_synced_at, last_sync_failed_at").single().then(must);
});
