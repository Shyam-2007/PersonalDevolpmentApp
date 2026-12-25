import { addDays, type DateString } from "@/lib/dates";
import type { Row } from "@/lib/db/rows";
import type { FeedItem } from "./feed";
import { canvasSettings } from "./settings";

type Saved = Pick<Row<"assignments">, "id" | "feed_uid" | "title" | "course" | "due_date" | "url" | "description">;

/** What a check has to add and change. Nothing is ever deleted, and ticks, steps and estimates are not touched. */
export function planSync(items: FeedItem[], saved: Saved[], today: DateString) {
  const byUid = new Map(saved.map((s) => [s.feed_uid, s]));
  const oldest = addDays(today, -canvasSettings.addPastDueDays);
  const added: FeedItem[] = [];
  const changed: { id: string; item: FeedItem }[] = [];
  let tooOld = 0;
  for (const item of items) {
    const row = byUid.get(item.uid);
    if (!row) {
      if (item.dueDate < oldest) tooOld++;
      else added.push(item);
    } else if (row.title !== item.title || row.course !== item.course || row.due_date !== item.dueDate
      || row.url !== item.url || row.description !== item.description) {
      changed.push({ id: row.id, item });
    }
  }
  return { added, changed, tooOld };
}

/** Whether opening the page should check Canvas by itself. */
export function isCheckDue(settings: Pick<Row<"study_settings">, "last_synced_at" | "last_sync_failed_at">, instant: Date): boolean {
  const age = (time: string | null) => (time ? instant.getTime() - Date.parse(time) : Infinity);
  return age(settings.last_synced_at) > canvasSettings.checkAfterHours * 3_600_000
    && age(settings.last_sync_failed_at) > canvasSettings.retryAfterMinutes * 60_000;
}

/** True when the newest check failed. */
export const lastCheckFailed = (s: Pick<Row<"study_settings">, "last_synced_at" | "last_sync_failed_at">) =>
  s.last_sync_failed_at !== null && (s.last_synced_at === null || Date.parse(s.last_sync_failed_at) > Date.parse(s.last_synced_at));
