"use client";

import { useState } from "react";
import { FilterChips } from "@/components/ui/chips";
import { SelectInput, TextInput } from "@/components/ui/fields";
import { useNotice } from "@/components/ui/notice";
import { useSave } from "@/components/ui/use-save";
import { monthDayShort } from "@/lib/dates";
import { isLead, leadRoles, roleTitles, type Person, type Task } from "@/lib/rules/honors";
import { addTask, deleteTask, saveTask } from "./actions";
import { useClub } from "./club";
import { ChipField, FormEnd } from "./form-parts";

/** What a new task starts with. With a meeting it is an action item, which needs who and when. */
export type TaskStart = { title?: string; eventId?: string; meetingId?: string; onSaved?: () => void };

/** "PR assistant 1", or a name with the role behind it. Long names are cut so the chip fits. */
function assistantLabel(person: Person, people: Person[]): string {
  const role = roleTitles[person.role];
  const name = person.name.trim();
  if (name) return `${name.length > 18 ? `${name.slice(0, 17).trim()}…` : name}, ${person.role === "pr_assistant" ? role : role.toLowerCase()}`;
  const same = people.filter((p) => p.role === person.role);
  return same.length > 1 ? `${role} ${same.indexOf(person) + 1}` : role;
}

export function TaskForm({ task, start = {}, onDone }: { task?: Task; start?: TaskStart; onDone: () => void }) {
  const { club: { people, events, goals, today } } = useClub();
  const isActionItem = !task && !!start.meetingId;
  const active = people.filter((p) => p.active);
  const leads = active.filter(isLead).sort((a, b) => leadRoles.findIndex((r) => r === a.role) - leadRoles.findIndex((r) => r === b.role));
  const assistants = active.filter((p) => !isLead(p));

  const owner = task ? (task.owner_kind === "person" ? active.find((p) => p.id === task.person_id)?.id ?? "unassigned" : task.owner_kind) : isActionItem ? "" : "me";
  const [title, setTitle] = useState(task?.title ?? start.title ?? "");
  const [who, setWho] = useState<string>(owner);
  const [showAssistants, setShowAssistants] = useState(assistants.some((p) => p.id === owner));
  const [due, setDue] = useState(task?.due_date ?? "");
  const eventId = task ? task.event_id : start.eventId;
  const [partOf, setPartOf] = useState(eventId ? `event:${eventId}` : task?.goal_id ? `goal:${task.goal_id}` : "");
  const { save, saving, error } = useSave();
  const notify = useNotice();

  const shownEvents = events.filter((e) => e.date >= today || e.id === eventId);
  const shownGoals = goals.filter((g) => !g.done_at || g.id === task?.goal_id);
  const input = { title, who, due, partOf };
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      save(() => (task ? saveTask(task.id, input) : addTask({ ...input, meetingId: start.meetingId })), () => {
        start.onSaved?.();
        onDone();
        if (isActionItem) notify({ text: "Added. It is on the board too." });
      });
    }}>
      <TextInput label="Task" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      <ChipField label="Who">
        <FilterChips label="Who" layout="wrap" value={assistants.some((p) => p.id === who) ? "assistants" : who}
          onChange={(value) => {
            if (value === "assistants") return setShowAssistants(!showAssistants);
            setWho(value);
            setShowAssistants(false);
          }}
          options={[
            { value: "me", label: "You" }, ...leads.map((p) => ({ value: p.id, label: roleTitles[p.role] })),
            ...(isActionItem ? [] : [{ value: "unassigned", label: "Not assigned" }]),
            ...(assistants.length ? [{ value: "assistants", label: "Assistants" }] : []),
          ]} />
        {showAssistants && (
          <FilterChips label="Assistants" layout="wrap" value={who} onChange={setWho}
            options={assistants.map((p) => ({ value: p.id, label: assistantLabel(p, people) }))} />
        )}
      </ChipField>
      <TextInput label="Due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      <SelectInput label="Part of (optional)" value={partOf} onChange={(e) => setPartOf(e.target.value)}>
        <option value="">Nothing</option>
        {shownEvents.length > 0 && <optgroup label="Events">{shownEvents.map((e) => <option key={e.id} value={`event:${e.id}`}>{e.title}, {monthDayShort(e.date)}</option>)}</optgroup>}
        {shownGoals.length > 0 && <optgroup label="Term goals">{shownGoals.map((g) => <option key={g.id} value={`goal:${g.id}`}>{g.title}</option>)}</optgroup>}
      </SelectInput>
      <FormEnd error={error} saving={saving} saveLabel="Save task"
        remove={task && { question: "Delete this task?", run: () => save(() => deleteTask(task.id), onDone) }} />
    </form>
  );
}
