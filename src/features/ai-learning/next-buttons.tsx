"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { useSave } from "@/components/ui/use-save";
import { setConceptStep } from "./actions";
import { explainId } from "./explain-box";
import { ExternalLink } from "./external-link";

/** The button in the top block. `actionKey` is the rule that matched. */
export function NextButtons({ actionKey, label, conceptId, resourceUrl, href }: {
  actionKey: string; label: string; conceptId?: string; resourceUrl: string | null; href: string;
}) {
  const { save, saving, error } = useSave();
  if (actionKey === "resource" || actionKey === "heavy-resource") {
    return resourceUrl && <ExternalLink href={resourceUrl} look="onPastel">{label}</ExternalLink>;
  }
  if (actionKey === "project") return <ButtonLink href={href} variant="onPastel">{label}</ButtonLink>;
  if (!conceptId) return null;
  if (actionKey === "try") {
    return (
      <>
        <Button variant="onPastel" disabled={saving} onClick={() => save(() => setConceptStep(conceptId, "try", true))}>{label}</Button>
        <FormError>{error}</FormError>
      </>
    );
  }
  return (
    <Button variant="onPastel" onClick={() => {
      const box = document.getElementById(explainId(conceptId));
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      box?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      box?.querySelector("textarea")?.focus({ preventScroll: true });
    }}>{label}</Button>
  );
}
