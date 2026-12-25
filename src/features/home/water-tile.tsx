"use client";

import { useWater, waterLeft } from "@/components/physique/use-water";
import { Button } from "@/components/ui/button";
import { PastelCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";

export function WaterTile({ ounces, target }: { ounces: number; target: number }) {
  const { shown, add } = useWater(ounces);
  return (
    <PastelCard color="blue" className="!gap-2 !p-4">
      <h2 className="text-body text-on-pastel-muted">Water</h2>
      <p className="text-mid font-semibold">{Math.round(shown)} oz</p>
      <p className="text-small text-on-pastel-muted">{waterLeft(shown, target)}</p>
      <Button variant="onPastel" className="mt-auto" aria-label="Add 8 oz of water" onClick={() => add(8)}><Icon name="plus" size={18} /> 8 oz</Button>
    </PastelCard>
  );
}
