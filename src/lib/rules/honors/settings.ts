import type { Enums } from "@/lib/db/rows";

export type Role = Enums<"club_role">;
export type LeadRole = "vice_president" | "secretary" | "treasurer" | "pr_manager";

/** Every number, date offset and starting text the Honors Club rules use. Change them here and nowhere else. */
export const honorsSettings = {
  maxActiveGoals: 3,
  /** "Not now" on "Decide how to measure" hides it this long. */
  snoozeDays: 7,

  /** A meeting this close without an agenda becomes the next action. */
  agendaDaysAhead: 3,
  agendaMinutes: 10,
  reviewMinutes: 15,
  /** The review is also asked for when the last one is more than this many days old. */
  reviewEveryDays: 7,
  /** Through this many days into a week (Monday is 0), a missed review of the week before comes first. */
  lastWeekReviewUntil: 2,

  /** The hint shows when Shyam holds more than one in this many open tasks, and at least `handOverMinTasks`. */
  handOverShare: 3,
  handOverMinTasks: 3,
  /** "Not now" keeps a task with Shyam this long. */
  keepDays: 7,
} as const;

/** The four leads, in the order the board shows them. */
export const leadRoles: readonly LeadRole[] = ["vice_president", "secretary", "treasurer", "pr_manager"];

export const roleTitles: Record<Role, string> = {
  vice_president: "Vice President", secretary: "Secretary", treasurer: "Treasurer", pr_manager: "PR manager",
  secondary_secretary: "Secondary secretary", secondary_treasurer: "Secondary treasurer", pr_assistant: "PR assistant",
};

/** Which lead a role works with when nobody is picked. */
export const usualLead: Record<Role, LeadRole> = {
  vice_president: "vice_president", secretary: "secretary", treasurer: "treasurer", pr_manager: "pr_manager",
  secondary_secretary: "secretary", secondary_treasurer: "treasurer", pr_assistant: "pr_manager",
};

/** Which lead a task fits, by simple words. The first match wins, and anything else goes to the Vice President. */
export const roleWords: readonly { role: LeadRole; words: RegExp }[] = [
  { role: "treasurer", words: /\b(budgets?|money|pay|payments?|spend(ing)?|costs?|receipts?|reimburse(ments?)?|funds?|funding|fundraisers?|invoices?)\b/i },
  { role: "secretary", words: /\b(lists?|rooms?|notes?|agendas?|minutes|bookings?|book|rosters?|sign-in sheets?)\b/i },
  { role: "pr_manager", words: /\b(posts?|posters?|flyers?|announce(ments?)?|instagram|social media|newsletters?|promote|reminders?)\b/i },
];

/** The starter checklist of a new event. `before` counts days back from the event, so -2 is two days after. */
export const eventChecklist: readonly { before: number; title: string; owner: "me" | LeadRole }[] = [
  { before: 28, title: "Set the goal and pick who runs it", owner: "me" },
  { before: 28, title: "Set the budget", owner: "treasurer" },
  { before: 21, title: "Book the room and any speaker", owner: "secretary" },
  { before: 14, title: "Announce it and open sign-ups", owner: "pr_manager" },
  { before: 7, title: "Confirm the room, supplies and helpers", owner: "vice_president" },
  { before: 2, title: "Send a reminder", owner: "pr_manager" },
  { before: 2, title: "Do a run-through", owner: "vice_president" },
  { before: 0, title: "Run the event", owner: "vice_president" },
  { before: -2, title: "Record spending", owner: "treasurer" },
  { before: -2, title: "Thank people and write a handover note", owner: "secretary" },
];

/** Shyam's three aims. `match` finds the aim again after its wording is edited. */
export const aims: readonly { title: string; match: RegExp; toDecide: string; idea: string }[] = [
  {
    title: "Reach more people", match: /\breach\b/i, toDecide: "Choose how to count it",
    idea: "You could count people reached through events, class visits and messages.",
  },
  {
    title: "Improve equity in the Honors Program", match: /\b(equity|barriers?)\b/i, toDecide: "Choose how to count it",
    idea: "You could count barriers found and removed, such as unclear requirements. Never write details about a student.",
  },
  {
    title: "Build software for the program", match: /\bsoftware\b/i, toDecide: "Choose the first problem",
    idea: "Once you know the first problem, put it in the goal and pick “Done or not”.",
  },
];

/** The first day (month-day) of each term. Mid-December already plans for spring. */
export const terms: readonly { from: string; name: string }[] = [
  { from: "01-01", name: "Spring" }, { from: "06-01", name: "Summer" }, { from: "08-01", name: "Fall" }, { from: "12-15", name: "Spring" },
];
