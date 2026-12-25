"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { addDays, type DateString } from "@/lib/dates";
import { getNow } from "@/lib/dates/now";
import { check, must, runAction, UserError } from "@/lib/db/result";
import { requireUser, type Db } from "@/lib/db/server";
import { checkInSettings, moveCalories, type Target } from "@/lib/rules/physique";
import { loadPeriod, loadPreviousWaist, loadTarget, PHOTO_BUCKET, PHOTO_LINK_SECONDS, periodStart, standing, suggestFor, type CheckIn } from "./data";

const { periodDays, minCalories, maxCalories, maintenanceCalories } = checkInSettings;
const refresh = () => revalidatePath("/", "layout");
const isId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);

/** The check-ins that can still be open or decide the next date. */
const recent = (db: Db, today: DateString) =>
  db.from("check_ins").select("*").lte("period_end", today).order("period_end", { ascending: false }).limit(20).then(must);

/** Finds the check-in being filled in, or starts one ending today. */
async function openCheckIn(db: Db, userId: string, today: DateString): Promise<CheckIn> {
  const { open, mode } = standing(await recent(db, today), today);
  if (open) return open;
  if (mode === "wait") throw new UserError("The next check-in is not due yet.");
  // Two photos sent at once both land here. The unique period end keeps it to one row.
  await db.from("check_ins").upsert({ user_id: userId, period_start: periodStart(today), period_end: today },
    { onConflict: "user_id,period_end", ignoreDuplicates: true }).then(check);
  return db.from("check_ins").select("*").eq("period_end", today).single().then(must);
}

export type Answers = { waist: string; energy: string; hunger: string; sleep: string; pain: boolean; notes: string };

export async function saveAnswers(answers: Answers) {
  return runAction(async () => {
    const waist = String(answers.waist).trim() === "" ? null : Number(answers.waist);
    if (waist !== null && !(waist >= 15 && waist <= 80)) throw new UserError("Waist needs to be a number of inches between 15 and 80, or empty.");
    const score = (value: string) => {
      if (value === "") return null;
      if (!/^[1-5]$/.test(value)) throw new UserError("Energy, hunger and sleep go from 1 to 5.");
      return Number(value);
    };
    const notes = String(answers.notes).trim();
    if (notes.length > 5000) throw new UserError("Notes can be up to 5,000 characters.");
    const values = {
      waist_in: waist, energy: score(answers.energy), hunger: score(answers.hunger), sleep: score(answers.sleep),
      pain: answers.pain === true, notes,
    };
    const { db, userId } = await requireUser();
    const { today } = await getNow();
    const open = await openCheckIn(db, userId, today);
    // Photos may have started it on an earlier day. The questions decide which 14 days it covers.
    const periodEnd = open.suggestion ? open.period_end : today;
    const [period, previousWaist, target] = await Promise.all([loadPeriod(db, periodEnd), loadPreviousWaist(db, periodEnd), loadTarget(db, today)]);
    const suggestion = suggestFor(period, values, previousWaist, target);
    const saved = await db.from("check_ins").update({ ...values, period_start: periodStart(periodEnd), period_end: periodEnd, suggestion, reason: suggestion.reason })
      .eq("id", open.id).is("decision", null).select("id").then(must);
    if (!saved.length) throw new UserError("This check-in was already decided.");
    refresh();
    return null;
  });
}

const addTarget = (db: Db, today: DateString, from: Target, change: Partial<Pick<Target, "calories" | "protein_g" | "carbs_g" | "fat_g" | "water_oz" | "phase">>, reason: string) =>
  db.from("targets").insert({
    start_date: today, reason, calories: from.calories, protein_g: from.protein_g, carbs_g: from.carbs_g, fat_g: from.fat_g,
    water_oz: from.water_oz, phase: from.phase, ...change,
  }).then(check);

/** Accept or reject. `seen` is what the screen showed, so a tap never accepts numbers Shyam did not see. */
export async function decide(input: { id: string; decision: "accepted" | "rejected"; seen: { calories: number; carbs_g: number } }) {
  return runAction(async () => {
    if (!isId(input.id) || (input.decision !== "accepted" && input.decision !== "rejected")) throw new UserError("Pick accept or keep.");
    const { db } = await requireUser();
    const { today, instant } = await getNow();
    const checkIn = await db.from("check_ins").select("*").eq("id", input.id).maybeSingle().then(check);
    if (!checkIn?.suggestion) throw new UserError("Answer the questions first.");
    if (checkIn.decision) { refresh(); return null; }
    if (today >= addDays(checkIn.period_end, periodDays)) throw new UserError("This check-in is over. Start a new one.");
    const [period, previousWaist, target] = await Promise.all([
      loadPeriod(db, checkIn.period_end), loadPreviousWaist(db, checkIn.period_end), loadTarget(db, today)]);
    const suggestion = suggestFor(period, checkIn, previousWaist, target);
    if (suggestion.calories !== input.seen.calories || suggestion.carbs_g !== input.seen.carbs_g) {
      refresh();
      throw new UserError("Your logs or targets changed, so the suggestion was worked out again. Look at it before deciding.");
    }
    // Only one tap can turn an empty decision into an answer, so a double tap cannot add two targets.
    const won = await db.from("check_ins").update({ decision: input.decision, decided_at: instant.toISOString(), suggestion, reason: suggestion.reason })
      .eq("id", checkIn.id).is("decision", null).select("id").then(must);
    if (won.length && input.decision === "accepted" && suggestion.calories !== target.calories) {
      try {
        const { calories, protein_g, carbs_g, fat_g } = suggestion;
        await addTarget(db, today, target, { calories, protein_g, carbs_g, fat_g }, `Check-in: ${suggestion.reason}`);
      } catch (error) {
        await db.from("check_ins").update({ decision: null, decided_at: null }).eq("id", checkIn.id);
        throw error;
      }
    }
    refresh();
    return null;
  });
}

export type TargetValues = Pick<Target, "calories" | "protein_g" | "carbs_g" | "fat_g" | "water_oz">;

export async function saveTargets(values: TargetValues) {
  return runAction(async () => {
    const { calories, protein_g, carbs_g, fat_g, water_oz } = values;
    if ([calories, protein_g, carbs_g, fat_g, water_oz].some((n) => !Number.isInteger(n) || n < 0 || n > 10_000)) {
      throw new UserError("Every target needs a whole number, 0 or more.");
    }
    if (calories < minCalories || calories > maxCalories) {
      throw new UserError(`Calories stay between ${minCalories.toLocaleString("en-US")} and ${maxCalories.toLocaleString("en-US")} in this phase.`);
    }
    if (protein_g > 500 || carbs_g > 1000 || fat_g > 400 || water_oz > 400) throw new UserError("One of those numbers looks too high. Check it again.");
    const { db } = await requireUser();
    const { today } = await getNow();
    const target = await loadTarget(db, today);
    const next = { calories, protein_g, carbs_g, fat_g, water_oz };
    // Saving the same numbers again, such as with a double tap, adds nothing.
    if ((Object.keys(next) as (keyof TargetValues)[]).some((key) => next[key] !== target[key])) await addTarget(db, today, target, next, "Edited by hand");
    refresh();
    return null;
  });
}

/** "Lean enough" moves to maintenance. Going back keeps the numbers and lets the check-in rules change them again. */
export async function setPhase(phase: "maintenance" | "recomp") {
  return runAction(async () => {
    if (phase !== "maintenance" && phase !== "recomp") throw new UserError("Pick a phase.");
    const { db } = await requireUser();
    const { today } = await getNow();
    const target = await loadTarget(db, today);
    if (target.phase !== phase) {
      if (phase === "recomp") await addTarget(db, today, target, { phase }, "Back to recomp");
      else await addTarget(db, today, target, { ...moveCalories(target, maintenanceCalories), phase }, "Lean enough: moved to maintenance");
    }
    refresh();
    return null;
  });
}

// Photos ----------------------------------------------------------------------
const maxBytes = 6 * 1024 * 1024;

/** Saves one photo, already shrunk by the browser. Form fields: angle, photo, and checkInId for an earlier check-in. */
export async function savePhoto(form: FormData) {
  return runAction(async () => {
    const { db, userId } = await requireUser();
    const angle = form.get("angle");
    const photo = form.get("photo");
    const checkInId = form.get("checkInId");
    if (angle !== "front" && angle !== "side" && angle !== "back") throw new UserError("Pick front, side or back.");
    if (!(photo instanceof File) || photo.size === 0) throw new UserError("Choose a photo first.");
    if (photo.size > maxBytes) throw new UserError("That photo is too large. The limit is 6 MB.");
    const bytes = new Uint8Array(await photo.arrayBuffer());
    // The name and type a browser sends can be wrong, so look at how the file starts too.
    if (photo.type !== "image/jpeg" || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new UserError("Only JPEG photos can be saved.");
    const { today } = await getNow();
    let id: string;
    if (checkInId === null) id = (await openCheckIn(db, userId, today)).id;
    else {
      const found = isId(checkInId) ? await db.from("check_ins").select("id").eq("id", checkInId).maybeSingle().then(check) : null;
      if (!found) throw new UserError("That check-in was not found.");
      id = found.id;
    }

    const bucket = db.storage.from(PHOTO_BUCKET);
    const path = `${userId}/${id}/${angle}-${randomUUID()}.jpg`;
    const old = await db.from("progress_photos").select("storage_path").eq("check_in_id", id).eq("angle", angle).maybeSingle().then(check);
    must(await bucket.upload(path, bytes, { contentType: "image/jpeg", cacheControl: "0" }));
    try {
      await db.from("progress_photos").upsert({ user_id: userId, check_in_id: id, angle, storage_path: path }, { onConflict: "check_in_id,angle" }).then(check);
    } catch (error) {
      await bucket.remove([path]);
      throw error;
    }
    refresh();
    if (old && (await bucket.remove([old.storage_path])).error) {
      throw new UserError("The new photo is saved, but the old file could not be removed. Delete the photo and add it again.");
    }
    return null;
  });
}

const findPhoto = async (db: Db, id: string) => {
  const photo = isId(id) ? await db.from("progress_photos").select("id, storage_path").eq("id", id).maybeSingle().then(check) : null;
  if (!photo) throw new UserError("That photo is already gone.");
  return photo;
};

export async function deletePhoto(id: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    const photo = await findPhoto(db, id);
    // The file goes first. If that fails, the row stays and deleting can be tried again.
    must(await db.storage.from(PHOTO_BUCKET).remove([photo.storage_path]));
    await db.from("progress_photos").delete().eq("id", photo.id).then(check);
    refresh();
    return null;
  });
}

/** A fresh link that works for 60 seconds. */
export async function photoLink(id: string) {
  return runAction(async () => {
    const { db } = await requireUser();
    const photo = await findPhoto(db, id);
    return must(await db.storage.from(PHOTO_BUCKET).createSignedUrl(photo.storage_path, PHOTO_LINK_SECONDS)).signedUrl;
  });
}
