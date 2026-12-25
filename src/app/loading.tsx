import { Skeleton } from "@/components/ui/card";
import { Column, Columns, Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page>
      <p role="status" className="sr-only">Loading</p>
      <Skeleton className="mb-1.5 h-[54px] w-44 !rounded-button" />
      <Columns>
        <Column><Skeleton className="h-52" /><Skeleton /></Column>
        <Column><Skeleton /><Skeleton /></Column>
        <Column className="hidden lg:flex"><Skeleton /><Skeleton /></Column>
      </Columns>
    </Page>
  );
}
