"use client";

import { PageHeader, physiqueTabs } from "@/components/shell/page-header";
import { Tabs } from "@/components/ui/tabs";

export function PastHeader({ subtitle }: { subtitle: string }) {
  return (
    <>
      <PageHeader title="Past check-in" subtitle={subtitle} back={{ href: "/physique/check-in", label: "Back to check-ins" }} />
      <div className="hidden lg:block"><Tabs tabs={physiqueTabs} label="Physique pages" /></div>
    </>
  );
}
