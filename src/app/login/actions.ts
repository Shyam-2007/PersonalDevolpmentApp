"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";

export async function signIn(_previous: string | null, form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  if (error) return "Could not sign in. Check your email and password.";
  redirect("/");
}
