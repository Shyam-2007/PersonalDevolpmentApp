"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/chips";
import { SelectInput, TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useSave } from "@/components/ui/use-save";
import { isLead, leadRoleOf, personWords, roleTitles, type Person } from "@/lib/rules/honors";
import { savePerson } from "./actions";
import { useClub } from "./club";
import { ChipField } from "./form-parts";

function officerDetail(person: Person, people: Person[]): string {
  const name = person.name.trim();
  if (!person.active) return `${name ? `${name}, n` : "N"}ot active`;
  if (isLead(person)) return name || "Add a name";
  const lead = people.find((p) => p.id === person.lead_id);
  const works = `orks with ${lead ? personWords(lead) : `the ${roleTitles[leadRoleOf(person, people)]}`}`;
  return name ? `${name}, w${works}` : `W${works}`;
}

export function OfficerList() {
  const { club: { people }, open } = useClub();
  return (
    <>
      <div>
        {people.map((p, i) => (
          <button key={p.id} type="button" onClick={() => open({ kind: "officer", person: p })}
            className={`flex min-h-14 w-full items-center gap-3 py-[9px] text-left ${i ? "border-t border-line" : ""}`}>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-medium">{roleTitles[p.role]}</span>
              <span className="text-small break-words text-muted">{officerDetail(p, people)}</span>
            </span>
            <Icon name="right" size={16} className="text-muted" />
          </button>
        ))}
      </div>
      <p className="text-small text-muted">Names and roles only. No contact details.</p>
    </>
  );
}

export function OfficerForm({ person, onDone }: { person: Person; onDone: () => void }) {
  const { club: { people } } = useClub();
  const leads = people.filter(isLead);
  const [name, setName] = useState(person.name);
  const [leadId, setLeadId] = useState(person.lead_id ?? leads.find((p) => p.role === leadRoleOf(person, people))?.id ?? "");
  const [active, setActive] = useState(person.active);
  const { save, saving, error } = useSave();
  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(() => savePerson(person.id, { name, leadId, active }), onDone); }}>
      <TextInput label="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off"
        hint="Name and role only. This app stores no emails, phone numbers or student IDs, and it sends nothing to anyone." />
      {!isLead(person) && (
        <SelectInput label="Works with" value={leadId} onChange={(e) => setLeadId(e.target.value)}>
          {leads.map((p) => <option key={p.id} value={p.id}>{p.name.trim() ? `${p.name.trim()}, ${roleTitles[p.role]}` : roleTitles[p.role]}</option>)}
        </SelectInput>
      )}
      <ChipField label="Helping this term">
        <FilterChips label="Helping this term" layout="fill" value={active ? "yes" : "no"} onChange={(v) => setActive(v === "yes")}
          options={[{ value: "yes", label: "Active" }, { value: "no", label: "Not active" }]} />
      </ChipField>
      {person.active && !active && <p className="text-small text-muted">Their open tasks move to “Not assigned”.</p>}
      <FormError>{error}</FormError>
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving" : "Save"}</Button>
    </form>
  );
}
