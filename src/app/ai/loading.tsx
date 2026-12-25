import { Skeleton } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page>
      <p role="status" className="sr-only">Loading</p>
      <Skeleton className="mb-1.5 h-[54px] w-40 !rounded-button" />
      <Skeleton className="h-[52px] !rounded-[18px] lg:w-[272px]" />
      <Columns>
        <Column><Skeleton className="h-[220px]" /></Column>
        <Column><Skeleton className="h-[280px]" /><Skeleton className="h-[140px]" /></Column>
        <Column className="hidden lg:flex"><Skeleton className="h-[320px]" /></Column>
      </Columns>
    </Page>
  );
}
