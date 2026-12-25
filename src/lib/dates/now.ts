import "server-only";
import { cookies } from "next/headers";
import { dateOf, minutesOf, type DateString } from ".";

export type Now = { instant: Date; today: DateString; minutes: number };

/**
 * The current moment in Los Angeles. Use this instead of `new Date()` in server code.
 * Outside production, a "test-now" cookie can set the clock so tests and screenshots are repeatable.
 */
export async function getNow(): Promise<Now> {
  let instant = new Date();
  if (process.env.NODE_ENV !== "production") {
    const fake = (await cookies()).get("test-now")?.value;
    if (fake && !Number.isNaN(Date.parse(fake))) instant = new Date(fake);
  }
  return { instant, today: dateOf(instant), minutes: minutesOf(instant) };
}
