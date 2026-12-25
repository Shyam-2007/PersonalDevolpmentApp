import type { ReactNode } from "react";
import type { Pastel } from "./card";

const colors: Record<Pastel | "plain", string> = {
  plain: "bg-input text-text", peach: "bg-peach text-on-pastel", lilac: "bg-lilac text-on-pastel",
  mint: "bg-mint text-on-pastel", yellow: "bg-yellow text-on-pastel", blue: "bg-blue text-on-pastel",
};
export function Tag({ color = "plain", children }: { color?: Pastel | "plain"; children: ReactNode }) {
  return <span className={`shrink-0 rounded-[9px] px-[9px] py-[3px] text-small font-semibold whitespace-nowrap ${colors[color]}`}>{children}</span>;
}
