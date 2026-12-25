import { monthDayShort } from "@/lib/dates";
import type { Pastel } from "@/components/ui/card";
import { answersOf, draftOf, inOrder, pathCount, planConcepts, safeUrl, stageNames, type AiInput } from "@/lib/rules/ai-learning";

export const aiTabs = [
  { href: "/ai", title: "This week" }, { href: "/ai/path", title: "Path" }, { href: "/ai/projects", title: "Projects" },
];

export type PathItem = {
  id: string; number: number; title: string; stage: number;
  resourceTitle: string; resourceUrl: string; tryThis: string;
  status: "waiting" | "active" | "review" | "clear" | "skipped";
  mark: { text: string; color: Pastel | "plain"; tick?: boolean } | null;
  /** The latest finished answer. Empty while the concept is waiting to be explained again. */
  answer: { date: string; text: string } | null;
  answerHidden: boolean;
  draft: string; attempt: number;
  canMoveUp: boolean; canMoveDown: boolean;
};

export function pathItems(input: AiInput): PathItem[] {
  const week = planConcepts(input);
  const { numberOf } = pathCount(input.concepts);
  const path = inOrder(input.concepts);
  return path.map((c, i) => {
    const answers = answersOf(c, input.explanations);
    const last = answers.at(-1);
    const due = c.status === "review" && Boolean(c.review_on && c.review_on <= input.today);
    const mark: PathItem["mark"] = c.status === "clear" ? { text: "Clear", color: "mint", tick: true }
      : due ? { text: "Back this week", color: "yellow" }
      : c.status === "review" && c.review_on ? { text: `Comes back ${monthDayShort(c.review_on)}`, color: "yellow" }
      : c.status === "skipped" ? { text: "Skipped", color: "plain" }
      : c.id === week.concept?.id ? { text: "This week", color: "blue" } : null;
    return {
      id: c.id, number: numberOf(c.id), title: c.title, stage: c.stage,
      resourceTitle: c.resource_title, resourceUrl: safeUrl(c.resource_url) ?? "", tryThis: c.try_this,
      status: c.status, mark,
      answer: last && !due ? { date: last.date, text: last.text } : null, answerHidden: Boolean(last && due),
      draft: draftOf(c, input.explanations)?.text ?? "", attempt: answers.length,
      canMoveUp: path[i - 1]?.stage === c.stage, canMoveDown: path[i + 1]?.stage === c.stage,
    };
  });
}

/** The four stages, each with its concepts and how many are clear. Skipped ones are not counted. */
export function stages(items: PathItem[]) {
  return Object.entries(stageNames).map(([key, name]) => {
    const own = items.filter((x) => x.stage === Number(key));
    const counted = own.filter((x) => x.status !== "skipped");
    return { stage: Number(key), name, items: own, clear: counted.filter((x) => x.status === "clear").length, total: counted.length };
  });
}
