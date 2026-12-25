"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Opens a form when the address asks for it, also when the page is already on screen.
 * It drops the query straight away, so nothing opens again after saving.
 */
export function useAsked(asked: boolean): [boolean, (open: boolean) => void] {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(asked);
  const [seen, setSeen] = useState(asked);
  if (seen !== asked) { setSeen(asked); if (asked) setOpen(true); }
  useEffect(() => { if (asked) router.replace(path, { scroll: false }); }, [asked, path, router]);
  return [open, setOpen];
}
