import { unstable_rethrow } from "next/navigation";

/** Returns a query's data, or throws its error. Never ignore a Supabase error. */
export function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  return result.data as NonNullable<T>;
}

/** For writes that return no rows, and for lookups that may find nothing. */
export function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

/** An error whose message is written for Shyam and safe to show. */
export class UserError extends Error {}

/** Wrap a server action's body so the page gets a plain message instead of a crash. */
export async function runAction<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: "That did not save. Check your connection and try again." };
  }
}
