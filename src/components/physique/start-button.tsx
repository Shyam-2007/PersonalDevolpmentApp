"use client";

import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { useSave } from "@/components/ui/use-save";
import { startWorkout } from "@/lib/physique/workout/start";

/** Starts a workout, or opens the running one, and goes to the Workout page. */
export function StartWorkoutButton({ templateId, children = "Start", errorClassName, ...props }: {
  templateId: string | null; errorClassName?: string;
} & Omit<ComponentProps<typeof Button>, "onClick">) {
  const router = useRouter();
  const { save, saving, error } = useSave();
  return (
    <>
      <Button {...props} disabled={saving} onClick={() => save(() => startWorkout(templateId), () => router.push("/physique/workout"))}>
        {saving ? "Starting" : children}
      </Button>
      {error && <div className={errorClassName}><FormError>{error}</FormError></div>}
    </>
  );
}
