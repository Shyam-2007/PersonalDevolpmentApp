"use server";

import { revalidatePath } from "next/cache";
import { addDays, type DateString } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError } from "@/lib/db/result";
import { requireUser } from "@/lib/db/server";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const refresh = () => revalidatePath("/", "layout");

/** No date means today by the server's clock, so a page left open past midnight still logs to the right day. */
async function checkDate(date: unknown): Promise<DateString> {
  const { today } = await getNow();
  if (date === undefined || date === null) return today;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || addDays(date, 0) !== date) {
    throw new UserError("That date does not exist.");
  }
  if (date > today) throw new UserError("Pick today or a day before it.");
  return date;
}

/** Adds water in fluid ounces and returns the new row's id, which removeWater takes for undo. */
export async function addWater(ounces: number, date?: DateString) {
  return runAction(async () => {
    const { db } = await requireUser();
    if (typeof ounces !== "number" || !Number.isFinite(ounces) || ounces <= 0 || ounces > 200) throw new UserError("Enter between 1 and 200 ounces.");
    const row = await db.from("water_logs").insert({ date: await checkDate(date), ounces }).select("id").single().then(must);
    refresh();
    return row.id;
  });
}

export async function removeWater(id: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    if (typeof id !== "string" || !uuid.test(id)) throw new UserError("That is not there any more. Refresh the page.");
    await db.from("water_logs").delete().eq("id", id).then(check);
    refresh();
    return null;
  });
}

/** One weigh-in a day. Saving again on the same day replaces it. */
export async function saveWeight(weight: number, date?: DateString) {
  return runAction(async () => {
    const { db, userId } = await requireUser();
    if (typeof weight !== "number" || !(weight >= 50 && weight <= 700)) throw new UserError("Enter a weight between 50 and 700 lb.");
    await db.from("body_weights")
      .upsert({ user_id: userId, date: await checkDate(date), weight: Math.round(weight * 10) / 10 }, { onConflict: "user_id,date" }).then(check);
    refresh();
    return null;
  });
}

export async function deleteWeight(date: DateString) {
  return runAction(async () => {
    const { db } = await requireUser();
    await db.from("body_weights").delete().eq("date", await checkDate(date)).then(check);
    refresh();
    return null;
  });
}
