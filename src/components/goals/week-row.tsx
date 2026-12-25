"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/chips";
import { NumberInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import type { Row } from "@/lib/db/rows";
import { saveWeek } from "@/lib/goals/actions";
import type { WeekPlan } from "@/lib/time-budget";

type Settings = Pick<Row<"goal_settings">, "club_minutes" | "ai_minutes" | "philosophy_minutes" | "pages_per_day" | "heavy_daily_minutes" | "weekly_budget_minutes">;

/** "Normal week" or "Heavy week" at the end of a goal page's first tab. `week` and `settings` come from loadWeek(). */
export function WeekRow({ week, settings, detail }: { week: WeekPlan; settings: Settings; /** Such as "About 90 min for the club". */ detail: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="!px-5 !py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium">{week.mode === "heavy" ? "Heavy week" : "Normal week"}</span>
          <span className="text-small text-muted">{detail}</span>
        </div>
        <Button onClick={() => setOpen(true)}>Change</Button>
      </div>
      {week.suggestPause && (
        <p className="text-small text-muted">Classes fill this week even with short sessions. It is fine to pause AI and Philosophy until Monday.</p>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="This week">
        <WeekForm week={week} settings={settings} onDone={() => setOpen(false)} />
      </Sheet>
    </Card>
  );
}

function WeekForm({ week, settings, onDone }: { week: WeekPlan; settings: Settings; onDone: () => void }) {
  const [mode, setMode] = useState(week.mode);
  const [club, setClub] = useState(String(settings.club_minutes));
  const [ai, setAi] = useState(String(settings.ai_minutes));
  const [philosophy, setPhilosophy] = useState(String(settings.philosophy_minutes));
  const [pages, setPages] = useState(String(settings.pages_per_day));
  const [heavy, setHeavy] = useState(String(settings.heavy_daily_minutes));
  const [budget, setBudget] = useState(String(settings.weekly_budget_minutes));
  const { save, saving, error } = useSave();
  const n = (text: string) => (text.trim() === "" ? NaN : Number(text));
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      save(() => saveWeek({ mode, clubMinutes: n(club), aiMinutes: n(ai), philosophyMinutes: n(philosophy), pagesPerDay: n(pages), heavyDailyMinutes: n(heavy), budgetMinutes: n(budget) }), onDone);
    }}>
      <p className="text-muted">
        Classes take {week.classMinutes.toLocaleString("en-US")} of {week.weeklyBudget.toLocaleString("en-US")} minutes
        {week.setByHand ? `. You set this to a ${week.mode} week.` : `, so this is a ${week.mode} week.`}
      </p>
      <FilterChips label="Kind of week" layout="fill" value={mode} onChange={setMode}
        options={[{ value: "normal", label: "Normal" }, { value: "heavy", label: "Heavy" }]} />
      <p className="text-small text-muted">Heavy asks for {settings.heavy_daily_minutes} minutes a day each of AI and philosophy.</p>
      <NumberInput label="Honors Club, minutes a week" value={club} onChange={(e) => setClub(e.target.value)} />
      <NumberInput label="AI, minutes a week" value={ai} onChange={(e) => setAi(e.target.value)} />
      <NumberInput label="Philosophy, minutes a week" value={philosophy} onChange={(e) => setPhilosophy(e.target.value)} />
      <NumberInput label="Pages a day" value={pages} onChange={(e) => setPages(e.target.value)} />
      <NumberInput label="Heavy week, minutes a day each" value={heavy} onChange={(e) => setHeavy(e.target.value)} />
      <NumberInput label="Whole week with classes, minutes" value={budget} onChange={(e) => setBudget(e.target.value)} />
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Save"}</Button>
    </form>
  );
}
