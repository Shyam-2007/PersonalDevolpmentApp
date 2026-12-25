import { Skeleton } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page>
      <p role="status" className="sr-only">Loading</p>
      <Skeleton className="mb-1.5 h-[54px] w-44 !rounded-button" />
      <div className="grid grid-cols-3 gap-2.5 lg:gap-4"><Skeleton className="h-[76px]" /><Skeleton className="h-[76px]" /><Skeleton className="h-[76px]" /></div>
      <Columns>
        <Column><Skeleton className="h-[272px]" /></Column>
        <Column><Skeleton className="h-[72px]" /></Column>
        <Column><Skeleton className="h-[72px]" /><Skeleton className="h-[72px]" /></Column>
      </Columns>
    </Page>
  );
}
