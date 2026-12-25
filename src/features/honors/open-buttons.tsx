"use client";

import type { ComponentProps, ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useClub, type ClubSheet } from "./club";

/** A button that opens one of the club forms. */
export function OpenButton({ sheet, children, ...props }: { sheet: ClubSheet; children: ReactNode } & Pick<ComponentProps<typeof Button>, "variant" | "className" | "aria-label">) {
  const { open } = useClub();
  return <Button aria-haspopup="dialog" onClick={() => open(sheet)} {...props}>{children}</Button>;
}

/** The + at the top right. On a laptop it is a full button with words. */
export function AddButton({ sheet, label }: { sheet: ClubSheet; label: string }) {
  const { open } = useClub();
  return (
    <>
      <IconButton label={label} aria-haspopup="dialog" className="bg-card text-text lg:hidden" onClick={() => open(sheet)}><Icon name="plus" size={22} /></IconButton>
      <Button variant="primary" aria-haspopup="dialog" className="max-lg:hidden" onClick={() => open(sheet)}><Icon name="plus" size={18} />{label}</Button>
    </>
  );
}

/** Arrow or pencil in a card's corner that opens a form. */
export function CornerButton({ sheet, label, icon = "edit", className = "text-muted" }: { sheet: ClubSheet; label: string; icon?: "edit" | "right"; className?: string }) {
  const { open } = useClub();
  return (
    <button type="button" aria-label={label} aria-haspopup="dialog" onClick={() => open(sheet)}
      className={`-my-3 -mr-3 flex size-11 shrink-0 items-center justify-center ${className}`}>
      <Icon name={icon} size={18} />
    </button>
  );
}
