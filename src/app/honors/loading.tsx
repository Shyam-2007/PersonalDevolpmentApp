import { Skeleton } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page>
      <p role="status" className="sr-only">Loading</p>
      <Skeleton className="mb-1.5 h-[54px] w-44 !rounded-button" />
      <Skeleton className="h-[52px] !rounded-[18px] lg:w-[480px]" />
      <Columns>
        <Column><Skeleton className="h-[190px]" /><Skeleton className="h-[230px]" /></Column>
        <Column className="hidden min-[700px]:flex"><Skeleton className="h-[180px]" /><Skeleton className="h-[120px]" /></Column>
        <Column className="hidden lg:flex"><Skeleton className="h-[312px]" /></Column>
      </Columns>
    </Page>
  );
}
