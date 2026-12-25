import { addDays, type DateString } from "@/lib/dates";
import { honorsSettings, leadRoles, roleTitles, roleWords, type LeadRole } from "./settings";
import { holderOf, isLead, leadRoleOf, numberWord, ownerOf, personWords, roleInSentence, type Person, type Task } from "./words";

export type GroupKey = "unassigned" | "me" | LeadRole;
export type BoardGroup = { key: GroupKey; title: string; /** "With the secondary secretary" */ detail: string; tasks: Task[] };

function groupKey(task: Task, people: Person[]): GroupKey {
  if (task.owner_kind === "me") return "me";
  const person = ownerOf(task, people);
  return person ? leadRoleOf(person, people) : "unassigned";
}

function groupDetail(role: LeadRole, people: Person[]): string {
  const active = people.filter((p) => p.active && leadRoleOf(p, people) === role);
  const lead = active.find((p) => p.role === role)?.name.trim();
  const helpers = active.filter((p) => !isLead(p));
  const unnamed = helpers.filter((p) => !p.name.trim());
  const words = [
    ...helpers.filter((p) => p.name.trim()).map((p) => p.name.trim()),
    ...[...new Set(unnamed.map((p) => p.role))].map((r) => {
      const n = unnamed.filter((p) => p.role === r).length;
      return n === 1 ? `the ${roleInSentence(r)}` : `${numberWord(n).toLowerCase()} ${roleInSentence(r)}s`;
    }),
  ];
  const helped = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0];
  return [lead, helped && `${lead ? "with" : "With"} ${helped}`].filter(Boolean).join(", ");
}

/** Open tasks as Not assigned, You, then the four leads. A lead's group includes their assistants' tasks. */
export function boardGroups(tasks: Task[], people: Person[]): BoardGroup[] {
  const open = tasks.filter((t) => !t.done_at);
  return (["unassigned", "me", ...leadRoles] as GroupKey[]).map((key) => ({
    key, tasks: open.filter((t) => groupKey(t, people) === key),
    title: key === "unassigned" ? "Not assigned" : key === "me" ? "You" : roleTitles[key],
    detail: key === "unassigned" || key === "me" ? "" : groupDetail(key, people),
  }));
}

/** For "Who has what": You, the leads with the most first, then Not assigned. */
export function boardCounts(groups: BoardGroup[]): BoardGroup[] {
  const place = (g: BoardGroup) => (g.key === "me" ? 0 : g.key === "unassigned" ? 2 : 1);
  return [...groups].sort((a, b) => place(a) - place(b) || b.tasks.length - a.tasks.length);
}

/** The lead a task fits, by simple words in its title. */
export const fittingRole = (title: string): LeadRole => roleWords.find((r) => r.words.test(title))?.role ?? "vice_president";

/** The date "Not now" writes in keep_until. */
export const keepUntil = (today: DateString) => addDays(today, honorsSettings.keepDays);
/** "Not now" always writes today + 7, so that exact date on any task means it was tapped today. */
export const saidNotNow = (tasks: Task[], today: DateString) => tasks.some((t) => t.keep_until === keepUntil(today));

export type HandOverHint = { held: number; open: number; task: Task; person: Person; title: string };

/** Suggests one task to hand over when too much sits with Shyam. */
export function handOverHint(tasks: Task[], people: Person[], today: DateString): HandOverHint | null {
  const open = tasks.filter((t) => !t.done_at);
  const mine = open.filter((t) => t.owner_kind === "me");
  if (mine.length < honorsSettings.handOverMinTasks || mine.length * honorsSettings.handOverShare <= open.length) return null;
  if (saidNotNow(tasks, today)) return null;
  const task = mine
    .filter((t) => !t.goal_id && !(t.keep_until && t.keep_until > today))
    // Latest due date first. Undated tasks only when nothing else is left.
    .sort((a, b) => (b.due_date ?? "").localeCompare(a.due_date ?? ""))[0];
  if (!task) return null;
  const person = [fittingRole(task.title), ...leadRoles].map((role) => holderOf(role, people)).find((p) => p !== null);
  return person ? { held: mine.length, open: open.length, task, person, title: `Hand “${task.title}” to ${personWords(person)}?` } : null;
}
