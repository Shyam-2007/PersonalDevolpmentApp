"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

const field = "mt-1 block h-11 w-full rounded-xl bg-[#303333] px-3";

// Plain on purpose. The foundation step replaces the styling.
export default function LoginPage() {
  const [error, action, pending] = useActionState(signIn, null);
  return (
    <main className="mx-auto max-w-sm p-4">
      <h1 className="text-[28px] font-semibold">Sign in</h1>
      <form action={action} className="mt-4 space-y-3">
        <label className="block">
          Email
          <input className={field} name="email" type="email" autoComplete="email" required />
        </label>
        <label className="block">
          Password
          <input
            className={field}
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button
          className="h-11 w-full rounded-[14px] bg-[#f6c7ae] font-medium text-[#1c1d1c]"
          disabled={pending}
        >
          {pending ? "Signing in" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
