import "server-only";
import { revalidatePath } from "next/cache";
import type { NewRow } from "@/lib/db/rows";
import { getNow } from "@/lib/dates/now";
import { check, must } from "@/lib/db/result";
import { requireUser, type Db } from "@/lib/db/server";
import { respread } from "@/lib/plan";
import { starterStepsFor } from "@/lib/rules/assignments";
import { downloadFeed, FeedError, parseFeed, type Feed, type FeedItem } from "./feed";
import { isCheckDue, planSync } from "./plan-sync";
import { canvasSettings } from "./settings";

export type SyncResult =
  | { status: "done"; added: number; changed: number; tooOld: number; unreadable: number }
  | { status: "failed" | "not-connected" | "not-due" };

/** The address is private: it is read here, on the server, and never returned, logged or put in an error. */
const feedAddress = () => process.env.CANVAS_FEED_URL?.trim() || null;
export const isCanvasConnected = () => feedAddress() !== null;

function* chunks<T>(list: T[], size: number): Generator<T[]> {
  for (let i = 0; i < list.length; i += size) yield list.slice(i, i + size);
}
const fields = (item: FeedItem) => ({ title: item.title, course: item.course, due_date: item.dueDate, url: item.url, description: item.description });

export async function syncCanvas({ onlyIfDue }: { onlyIfDue: boolean }): Promise<SyncResult> {
  const { db } = await requireUser();
  const address = feedAddress();
  if (!address) return { status: "not-connected" };
  const { instant, today } = await getNow();
  const settings = await db.from("study_settings").select("id, last_synced_at, last_sync_failed_at").single().then(must);
  if (onlyIfDue && !isCheckDue(settings, instant)) return { status: "not-due" };

  let feed: Feed;
  try {
    feed = parseFeed(await downloadFeed(address, canvasSettings));
  } catch (error) {
    console.error(`Canvas check failed: ${error instanceof FeedError ? error.reason : "unknown"}`);
    await db.from("study_settings").update({ last_sync_failed_at: instant.toISOString() }).eq("id", settings.id).then(check);
    revalidatePath("/", "layout");
    return { status: "failed" };
  }

  const seen = { last_seen_at: instant.toISOString() };
  const uids = feed.items.map((i) => i.uid);
  const saved = [];
  for (const some of chunks(uids, 100)) {
    saved.push(...await db.from("assignments").select("id, feed_uid, title, course, due_date, url, description").in("feed_uid", some).then(must));
  }
  const { added, changed, tooOld } = planSync(feed.items, saved, today);

  for (const some of chunks(changed, 20)) {
    await Promise.all(some.map(({ id, item }) => db.from("assignments").update(fields(item)).eq("id", id).then(check)));
  }
  let addedCount = 0;
  for (const some of chunks(added, 100)) addedCount += await addFromFeed(db, some);
  for (const some of chunks(uids, 100)) await db.from("assignments").update(seen).in("feed_uid", some).then(check);

  await respread(db);
  await db.from("study_settings").update({ last_synced_at: instant.toISOString(), last_sync_failed_at: null }).eq("id", settings.id).then(check);
  revalidatePath("/", "layout");
  return { status: "done", added: addedCount, changed: changed.length, tooOld, unreadable: feed.unreadable };
}

/** Adds assignments with their starter steps. If another check just added one, it is left alone. */
async function addFromFeed(db: Db, items: FeedItem[]): Promise<number> {
  const rows = await db.from("assignments")
    .upsert(items.map((item) => ({ feed_uid: item.uid, ...fields(item) })), { onConflict: "user_id,feed_uid", ignoreDuplicates: true })
    .select("id, title").then(must);
  try {
    await db.from("assignment_steps").insert(rows.flatMap(starterRows)).then(check);
  } catch (error) {
    // Take the half-added assignments back out, so the next check adds them with their steps.
    await db.from("assignments").delete().in("id", rows.map((r) => r.id)).then(check);
    throw error;
  }
  return rows.length;
}

export const starterRows = ({ id, title }: { id: string; title: string }): NewRow<"assignment_steps">[] =>
  starterStepsFor(title).map((step, position) => ({ assignment_id: id, position, ...step }));
