import type { Metadata } from "next";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { Column, Columns } from "@/components/ui/page";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ClubPage } from "@/features/honors/club-page";
import { HandOverCard } from "@/features/honors/hand-over-card";
import { AddButton, CornerButton, OpenButton } from "@/features/honors/open-buttons";
import { TaskList, UnassignedList } from "@/features/honors/task-list";
import { loadHonors } from "@/lib/goals";
import { boardCounts, boardGroups, handOverHint, holderOf, numberWord, plural, type BoardGroup, type HonorsInput, type LeadRole } from "@/lib/rules/honors";

export const metadata: Metadata = { title: "Club board" };

export default async function BoardPage({ searchParams }: PageProps<"/honors/board">) {
  const club = await loadHonors();
  const { today, people, tasks } = club;
  const groups = boardGroups(tasks, people);
  const open = groups.reduce((sum, g) => sum + g.tasks.length, 0);
  const hint = handOverHint(tasks, people, today);
  const [unassigned, me, ...leads] = groups;
  const helping = people.filter((p) => p.active).length;
  return (
    <ClubPage subtitle={open ? plural(open, "open task") : "No open tasks"} sheet={(await searchParams).new === "task" ? { kind: "task" } : null}
      actions={<AddButton sheet={{ kind: "task" }} label="Add a task" />}>
      <Columns>
        <Column>
          {hint && <HandOverCard hint={hint} />}
          {open ? <Counts groups={groups} /> : (
            <EmptyState title="Board" text="No open tasks. Tasks from events and meetings show up here.">
              <OpenButton variant="primary" sheet={{ kind: "task" }}>Add a task</OpenButton>
            </EmptyState>
          )}
          {unassigned.tasks.length > 0 && <Group group={unassigned} club={club} />}
        </Column>
        <Column className="max-[699px]:contents">
          {me.tasks.length > 0 && <Group group={me} club={club} />}
          <Card className="max-[699px]:order-last">
            <CardHeader title="Officers"><CornerButton sheet={{ kind: "officers" }} label="Open officers" icon="right" /></CardHeader>
            <p className="text-muted">{numberWord(helping)} {helping === 1 ? "person" : "people"}. Add names and change who backs up whom.</p>
          </Card>
        </Column>
        <Column className="empty:hidden">{leads.filter((g) => g.tasks.length > 0).map((g) => <Group key={g.key} group={g} club={club} />)}</Column>
      </Columns>
    </ClubPage>
  );
}

/** Bars are lilac for Shyam and a quieter lilac for everyone else, as in the mockup. */
function Counts({ groups }: { groups: BoardGroup[] }) {
  const most = Math.max(...groups.map((g) => g.tasks.length));
  return (
    <Card>
      <CardHeader title="Who has what" />
      {boardCounts(groups).map((g) => (
        <div key={g.key} className="flex min-h-7 items-center gap-3">
          <span className={`w-28 shrink-0 ${g.key === "me" ? "font-semibold" : ""}`}>{g.title}</span>
          <ProgressBar className="flex-1" label={`${g.title}: ${plural(g.tasks.length, "open task")}`} value={g.tasks.length} max={most} color={g.key === "me" ? "var(--color-lilac)" : "#8f86a8"} />
          <span className="min-w-4 text-right font-semibold">{g.tasks.length}</span>
        </div>
      ))}
    </Card>
  );
}

function Group({ group, club }: { group: BoardGroup; club: HonorsInput }) {
  const lead = group.key === "me" || group.key === "unassigned" ? null : holderOf(group.key as LeadRole, club.people);
  return (
    <Card aria-label={group.title}>
      <CardHeader title={group.title}><span className="shrink-0 text-muted">{group.tasks.length} open</span></CardHeader>
      {group.detail && <p className="text-small break-words text-muted">{group.detail}</p>}
      {group.key === "unassigned" ? <UnassignedList tasks={group.tasks} />
        : <TaskList tasks={group.tasks} show="part" leaves hideOwner={group.key === "me" ? "You" : lead?.name.trim() || group.title} />}
    </Card>
  );
}
