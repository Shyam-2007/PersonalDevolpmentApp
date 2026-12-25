"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Page } from "@/components/ui/page";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Page>
      <Card className="max-w-md border-2 border-peach" role="alert">
        <h1 className="flex items-center gap-2 text-head font-semibold"><Icon name="warning" className="text-peach" />This page did not load</h1>
        <p className="text-muted">Your saved data is safe. Check your connection, then try again.</p>
        <Button variant="primary" onClick={() => { reset(); window.location.reload(); }}>Try again</Button>
      </Card>
    </Page>
  );
}
