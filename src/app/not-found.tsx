import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Page } from "@/components/ui/page";

export default function NotFound() {
  return (
    <Page>
      <Card className="max-w-md">
        <h1 className="text-head font-semibold">Nothing here</h1>
        <p className="text-muted">This page does not exist, or the item was deleted.</p>
        <ButtonLink href="/" variant="primary">Go to Home</ButtonLink>
      </Card>
    </Page>
  );
}
