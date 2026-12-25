// Pure calculations for the AI page, Home and the Goals sheet. No database calls.
import { addDays, weekStart, type DateString } from "@/lib/dates";
import type { GoalSummary, NextAction, Progress } from "../types";
import type { AiInput, Concept, ConceptWeek, Explanation, Project, Returning } from "./types";
import { isVideo, midSentence, safeUrl, sentence, sourceName, topic, weeksAgo } from "./words";
export type * from "./types";
export * from "./words";

/** This many concepts coming back means no new one starts that week. */
export const WAITING_LIMIT = 2;
/** First guesses. A project should fit in about 4 hours. */
export const MINUTES = { watch: 20, read: 30, try: 20, explain: 10 } as const;

type Learning = Pick<AiInput, "today" | "concepts" | "explanations">;

/** Path order: stage first, then position. Added concepts land at the end of their stage. */
export const inOrder = (concepts: Concept[]): Concept[] =>
  [...concepts].sort((a, b) => a.stage - b.stage || a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));

/** A concept's finished explanations, oldest first. Drafts have no result and are left out. */
export const answersOf = (concept: Pick<Concept, "id">, explanations: Explanation[]): Explanation[] =>
  explanations.filter((e) => e.concept_id === concept.id && e.result)
    .sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
export const draftOf = (concept: Pick<Concept, "id">, explanations: Explanation[]): Explanation | undefined =>
  explanations.find((e) => e.concept_id === concept.id && !e.result);

/** A step without a resource or a thing to try counts as done, so a concept added with only a title still works. */
export const resourceDone = (c: Concept) => Boolean(c.resource_done_at) || (!c.resource_title && !safeUrl(c.resource_url));
export const tryDone = (c: Concept) => Boolean(c.tried_at) || !c.try_this;

/** "Not yet" brings a concept back on the next Monday. */
export const comesBackOn = (today: DateString): DateString => addDays(weekStart(today), 7);

export function planConcepts({ today, concepts, explanations }: Learning): ConceptWeek {
  const monday = weekStart(today);
  const path = inOrder(concepts);
  // Answers from before a skipped concept was brought back and started again do not count.
  const run = (c: Concept) => answersOf(c, explanations).filter((e) => !c.started_on || e.date >= c.started_on);

  const returning = path.flatMap((concept): Returning[] => {
    if (concept.status !== "review" && concept.status !== "clear") return [];
    const answers = run(concept);
    const before = answers.filter((e) => e.date < monday).at(-1);
    if (concept.status === "review" && concept.review_on && concept.review_on <= today) {
      return [{ concept, since: answers.at(-1)?.date ?? addDays(concept.review_on, -7), answered: false }];
    }
    return before?.result === "not_yet" && answers.at(-1)!.date >= monday ? [{ concept, since: before.date, answered: true }] : [];
  });
  const blocked = returning.length >= WAITING_LIMIT;

  const active = path.find((c) => c.status === "active");
  if (active) return { concept: active, answered: false, returning, blocked: false };
  // One concept a week, so the next one waits for Monday after this week's was answered for the first time.
  const finished = path.find((c) => (c.status === "clear" || c.status === "review") && (run(c)[0]?.date ?? "") >= monday);
  if (finished) return { concept: finished, answered: true, returning, blocked: false };
  return { concept: (!blocked && path.find((c) => c.status === "waiting")) || null, answered: false, returning, blocked };
}

/** "Concept 5 of 13". Skipped ones are not counted. */
export function pathCount(concepts: Concept[]) {
  const counted = inOrder(concepts).filter((c) => c.status !== "skipped");
  return {
    total: counted.length,
    clear: counted.filter((c) => c.status === "clear").length,
    /** 1 for the first concept, 0 for a skipped one. */
    numberOf: (id: string) => counted.findIndex((c) => c.id === id) + 1,
  };
}

/** The Sunday when the last concept is done, at one new concept a week from now. Null when nothing is left. */
export function expectedFinish(input: Learning): DateString | null {
  const monday = weekStart(input.today);
  const week = planConcepts(input);
  const left = input.concepts.filter((c) => c.status === "waiting" || c.status === "active").length;
  const startsNow = week.concept && !week.answered;
  const lastNew = left ? addDays(monday, 7 * (left - (startsNow ? 1 : 0)) + 6) : "";
  // Concepts that come back are done beside a new one, so they matter only when they are the last ones.
  const lastBack = input.concepts.filter((c) => c.status === "review")
    .map((c) => addDays(weekStart(c.review_on && c.review_on > input.today ? c.review_on : input.today), 6)).sort().at(-1) ?? "";
  return (lastNew > lastBack ? lastNew : lastBack) || null;
}

/** The one active monthly project. The first project stays open beside it. */
export const monthlyProject = (projects: Project[]): Project | undefined => projects.find((p) => p.monthly && p.status === "active");
export const finishedThisMonth = (projects: Project[], today: DateString): Project | undefined =>
  projects.find((p) => p.monthly && p.status === "finished" && p.finished_on?.slice(0, 7) === today.slice(0, 7));

/** What the next Monday brings, or null when the path has nothing more. */
function nextMonday(input: AiInput): string | null {
  const open = input.concepts.filter((c) => c.status === "review");
  if (open.length >= WAITING_LIMIT) return "Next Monday: explain the ideas that come back.";
  const next = inOrder(input.concepts).find((c) => c.status === "waiting");
  if (next) return `Next Monday: ${sentence(midSentence(next.title))}`;
  return open.length ? `Next Monday: explain ${midSentence(topic(open[0]))} again.` : null;
}

/** First match wins, in the order of section 10b. */
export function nextAiAction(input: AiInput): NextAction {
  const { today, projects } = input;
  const week = planConcepts(input);
  const heavy = input.week.mode === "heavy";
  const concept = week.answered ? null : week.concept;
  const act = (key: string, title: string, detail: string, minutes: number | null, buttonLabel: string | null, href = "/ai"): NextAction =>
    ({ key, title, detail, minutes, buttonLabel, href, done: false });
  const rest = (key: string, title: string, detail: string): NextAction =>
    ({ key, title, detail, minutes: null, buttonLabel: null, href: "/ai", done: true });

  const watch = isVideo(concept?.resource_url);
  const resourceName = concept?.resource_title || sourceName(concept?.resource_url);
  if (heavy) {
    // Only the resource is asked for. Everything else waits without being lost.
    if (concept && !resourceDone(concept)) {
      const minutes = input.week.heavyDailyMinutes;
      return act("heavy-resource", `${watch ? "Watch" : "Read"} ${minutes} minutes of ${resourceName}`,
        "Heavy class week, so this is all for today. The project is paused.", minutes, safeUrl(concept.resource_url) ? "Open" : null);
    }
    if (concept || week.returning.some((r) => !r.answered) || monthlyProject(projects)) {
      return rest("heavy-done", "Enough for a heavy week", "Classes come first. The rest waits here for a calmer week.");
    }
  } else {
    const back = week.returning.find((r) => !r.answered);
    if (back) {
      return act("again", `Explain ${midSentence(topic(back.concept))} again`,
        `It was “Not yet” ${weeksAgo(back.since, today)}. Your old answer shows after you write.`, MINUTES.explain, "Write it");
    }
    if (concept && !resourceDone(concept)) {
      const minutes = watch ? MINUTES.watch : MINUTES.read;
      const source = sourceName(concept.resource_url);
      return act("resource", `${watch ? "Watch" : "Read"} ${resourceName}`,
        `About ${minutes} min${source && source !== resourceName ? `, from ${source}` : ""}. Then tick it off below.`, minutes, safeUrl(concept.resource_url) ? "Open" : null);
    }
    if (concept && !tryDone(concept)) {
      return act("try", `Try it: ${midSentence(concept.try_this)}`, `About ${MINUTES.try} min. Small and rough is fine.`, MINUTES.try, "I did it");
    }
    if (concept) {
      const lookBack = !concept.resource_title && !concept.resource_url ? "Your notes stay closed." : `No looking back at the ${watch ? "video" : "page"}.`;
      return act("explain", `Explain ${midSentence(topic(concept))} in your words`, `About ${MINUTES.explain} min. ${lookBack}`, MINUTES.explain, "Write it");
    }
    const project = monthlyProject(projects);
    if (project) {
      return act("project", `Work on ${project.title}`, project.goal ? `${sentence(project.goal)} About 4 hours in all.` : "About 4 hours in all.", null, "Open project", "/ai/projects");
    }
  }

  const next = nextMonday(input);
  if (next) return rest("week-done", "Done for this week", next);
  const { total } = pathCount(input.concepts);
  return total
    ? rest("path-done", `All ${total} explained`, "Add your own concepts, or keep going with projects.")
    : rest("path-empty", "Nothing on your path", "Add a concept, or bring back one you skipped.");
}

function aiProgress(input: AiInput): Progress | null {
  const { total, clear, numberOf } = pathCount(input.concepts);
  if (!total) return null;
  const week = planConcepts(input);
  const shown = (week.answered ? null : week.concept) ?? week.returning.find((r) => !r.answered)?.concept;
  return { value: clear / total, text: shown ? `Concept ${numberOf(shown.id)} of ${total}` : `${clear} of ${total} concepts explained` };
}

export const summarizeAi = (input: AiInput): GoalSummary => ({ next: nextAiAction(input), progress: aiProgress(input) });
