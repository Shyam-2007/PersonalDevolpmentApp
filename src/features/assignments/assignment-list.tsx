"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { FilterChips } from "@/components/ui/chips";
import { Icon } from "@/components/ui/icon";
import { AssignmentButton } from "./assignment-form";
import { listSettings } from "./settings";

export type ListItem = {
  id: string; title: string; course: string; done: boolean;
  /** Due after the first days that are shown. */
  later: boolean;
  /** "Sat" and "13", with the whole date read aloud. */
  top: string; day: string; fullDate: string; detail: string; stepsDone: number; steps: number;
};

function Row({ item, first }: { item: ListItem; first: boolean }) {
  return (
    <li>
      <Link href={`/assignments/${item.id}`} className={`flex min-h-14 items-center gap-3 py-[9px] ${first ? "" : "border-t border-line"}`}>
        <span className="w-11 shrink-0 text-center text-small leading-[1.15] text-muted">
          <span className="sr-only">{item.fullDate}</span>
          <span aria-hidden="true">{item.top}<b className="block text-[20px] leading-[1.15] font-semibold text-text">{item.day}</b></span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 break-words">
          <span className="font-medium">{item.title}</span>
          {item.detail && <span className="text-small text-muted">{item.detail}</span>}
        </span>
        <span className="shrink-0 text-small text-muted">{item.stepsDone} of {item.steps}<span className="sr-only"> steps done</span></span>
        <Icon name="right" size={16} className="text-muted" />
      </Link>
    </li>
  );
}

/** All assignments by due date, with a course filter. Finished ones are behind the last row. */
export function AssignmentList({ items, courses }: { items: ListItem[]; courses: string[] }) {
  const [picked, setPicked] = useState("");
  const [showLater, setShowLater] = useState(false);
  const [finishedShown, setFinishedShown] = useState(0);
  const course = courses.includes(picked) ? picked : "";
  const mine = items.filter((i) => !course || i.course === course);
  const open = mine.filter((i) => !i.done);
  const finished = mine.filter((i) => i.done);
  const soon = open.filter((i) => !i.later);
  const later = open.length - soon.length;
  const shown = showLater ? open : soon;
  const more = "flex min-h-11 items-center justify-between gap-3 border-t border-line pt-2.5 text-left text-muted";
  return (
    <Card>
      <CardHeader title="All assignments"><AssignmentButton look="icon" /></CardHeader>
      {courses.length > 0 && (
        <FilterChips label="Course" value={course} onChange={setPicked} options={[{ value: "", label: "All" }, ...courses.map((c) => ({ value: c, label: c }))]} />
      )}
      {shown.length > 0 ? <ul>{shown.map((i, n) => <Row key={i.id} item={i} first={n === 0} />)}</ul>
        : <p className="break-words text-muted">
            {later ? `Nothing due${course && ` for ${course}`} in the next ${listSettings.daysShown} days.` : `Nothing due${course && ` for ${course}`} in the next year.`}
          </p>}
      {later > 0 && (
        <button type="button" className={more} aria-expanded={showLater} onClick={() => setShowLater(!showLater)}>
          <span>{showLater ? "Hide later ones" : "Show later ones"}</span>
          <span className="flex items-center gap-1.5">{later} <Icon name={showLater ? "down" : "right"} size={16} /></span>
        </button>
      )}
      {finished.length > 0 && (
        <button type="button" className={more} aria-expanded={finishedShown > 0} onClick={() => setFinishedShown(finishedShown ? 0 : listSettings.finishedPerPage)}>
          <span>Finished</span>
          <span className="flex items-center gap-1.5">{finished.length} <Icon name={finishedShown ? "down" : "right"} size={16} /></span>
        </button>
      )}
      {finishedShown > 0 && finished.length > 0 && <ul aria-label="Finished assignments">{finished.slice(0, finishedShown).map((i) => <Row key={i.id} item={i} first={false} />)}</ul>}
      {finishedShown > 0 && finished.length > finishedShown && (
        <button type="button" className="min-h-11 font-semibold" onClick={() => setFinishedShown(finishedShown + listSettings.finishedPerPage)}>Show more finished</button>
      )}
    </Card>
  );
}
