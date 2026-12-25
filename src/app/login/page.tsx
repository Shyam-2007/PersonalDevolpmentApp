"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { signIn } from "./actions";

export default function LoginPage() {
  const [error, action, pending] = useActionState(signIn, null);
  return (
    <main className="mx-auto flex max-w-[420px] flex-col gap-3 px-4 pt-7">
      <h1 className="text-title font-semibold">Sign in</h1>
      <Card>
        <form action={action} className="flex flex-col gap-3">
          <TextInput label="Email" name="email" type="email" autoComplete="email" required />
          <TextInput label="Password" name="password" type="password" autoComplete="current-password" required />
          <FormError>{error}</FormError>
          <Button type="submit" variant="primary" disabled={pending}>{pending ? "Signing in" : "Sign in"}</Button>
        </form>
      </Card>
    </main>
  );
}
