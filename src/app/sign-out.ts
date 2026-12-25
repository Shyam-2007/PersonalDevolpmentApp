"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";

/** Signs out on this device only. */
export async function signOut() {
  await (await createClient()).auth.signOut({ scope: "local" });
  redirect("/login");
}
