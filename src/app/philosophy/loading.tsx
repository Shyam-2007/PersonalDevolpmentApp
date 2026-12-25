import { Skeleton } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page>
      <p role="status" className="sr-only">Loading</p>
      <Skeleton className="mb-1.5 h-[54px] w-44 !rounded-button" />
      <Skeleton className="h-[52px] !rounded-[18px] lg:w-[262px]" />
      <Columns>
        <Column><Skeleton className="h-[225px]" /><Skeleton className="h-[235px]" /></Column>
        <Column className="hidden min-[700px]:flex"><Skeleton className="h-[235px]" /><Skeleton className="h-[255px]" /></Column>
        <Column className="hidden lg:flex"><Skeleton className="h-[270px]" /></Column>
      </Columns>
    </Page>
  );
}
