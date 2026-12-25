import type { ReactNode } from "react";
import { GoalHeader } from "@/components/shell/page-header";
import { Page } from "@/components/ui/page";
import { loadHonors } from "@/lib/goals";
import { ClubProvider, type ClubSheet } from "./club";

const tabs = [
  { href: "/honors", title: "Overview" }, { href: "/honors/events", title: "Events" }, { href: "/honors/meetings", title: "Meetings" },
  { href: "/honors/board", title: "Board" }, { href: "/honors/handover", title: "Handover" },
];

/** Wraps a club screen with the forms every row and button can open. */
export async function ClubForms({ sheet = null, children }: { sheet?: ClubSheet | null; children: ReactNode }) {
  const { today, people, events, goals } = await loadHonors();
  return <ClubProvider club={{ today, people, events, goals }} initial={sheet}>{children}</ClubProvider>;
}

/** Title, tabs and forms for the five club tabs. `sheet` opens a form straight away, from an address such as ?new=task. */
export function ClubPage({ subtitle, actions, sheet, children }: { subtitle: string; actions?: ReactNode; sheet?: ClubSheet | null; children: ReactNode }) {
  return (
    <Page>
      <ClubForms sheet={sheet}>
        <GoalHeader title="Honors Club" subtitle={subtitle} tabs={tabs} actions={actions} />
        {children}
      </ClubForms>
    </Page>
  );
}
