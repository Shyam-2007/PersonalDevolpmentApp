import "server-only";
import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseKey, supabaseUrl } from "./env";
import type { Database } from "./types";

export type Db = SupabaseClient<Database>;

/** Database client for server code, signed in as the visitor. One per request. */
export const createClient = cache(async (): Promise<Db> => {
  const cookieStore = await cookies();
  return createServerClient<Database>(supabaseUrl(), supabaseKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Pages cannot write cookies. src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
});

/** The signed-in user's id, or null. The token's signature is checked. */
export const getUserId = cache(async () => {
  const { data } = await (await createClient()).auth.getClaims();
  return data?.claims.sub ?? null;
});

/** For pages and server actions: a client and user id, or a trip to the sign-in page. */
export async function requireUser(): Promise<{ db: Db; userId: string }> {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  return { db: await createClient(), userId };
}
