"use server";

import { revalidatePath } from "next/cache";
import { addDays } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, runAction, UserError } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";
import { sleepInstants } from "@/lib/rules/home";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** No wakeDate means this morning, by the server's clock. */
export async function saveSleep(input: { wakeDate: string | null; asleep: string; awake: string }) {
  return runAction(async () => {
    const { db, userId } = await requireUser();
    const { today, instant } = await getNow();
    const wakeDate = input.wakeDate ?? today;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(wakeDate) || wakeDate > today || wakeDate < addDays(today, -60)) {
      throw new UserError("Pick a day in the last 60 days.");
    }
    if (!TIME.test(input.asleep) || !TIME.test(input.awake)) throw new UserError("Fill in both times.");
    const times = sleepInstants(wakeDate, input.asleep, input.awake);
    if (!times) throw new UserError("The two times are the same.");
    if (times.awakeAt > instant) throw new UserError("The wake time has not happened yet.");
    await db.from("sleep_logs").upsert({
      user_id: userId, wake_date: wakeDate, asleep_at: times.asleepAt.toISOString(), awake_at: times.awakeAt.toISOString(),
    }, { onConflict: "user_id,wake_date" }).then(check);
    revalidatePath("/", "layout");
    return null;
  });
}

export async function deleteSleep(wakeDate: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    await db.from("sleep_logs").delete().eq("wake_date", wakeDate).then(check);
    revalidatePath("/", "layout");
    return null;
  });
}
