import { addDays, daysBetween, monthDayShort, weekStart, type DateString } from "@/lib/dates";
import type { Concept } from "./types";

export const stageNames: Record<number, string> = { 1: "Basics", 2: "Neural networks", 3: "Language models", 4: "AI apps" };

/** The full address if it is a normal web link, otherwise null. Anything else, such as "javascript:", is never shown or saved. */
export function safeUrl(text: string | null | undefined): string | null {
  try {
    const url = new URL((text ?? "").trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** "How it improves" becomes "how it improves". "AI apps" keeps its capitals. */
export const midSentence = (text: string) => (/^[A-Z](?=[a-z]|\s)/.test(text) && !/^I\s/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

const notATopic = /\b(guide|course|module|lesson|video|tutorial|book|chapter|part|article|overview|intro|introduction)\b/i;
/**
 * What to call the idea in "Explain … in your words". A short resource title such as "Gradient descent" reads best.
 * Longer ones, such as "But what is a neural network?", give way to the concept's own title.
 */
export function topic(concept: Pick<Concept, "title" | "resource_title">): string {
  const name = concept.resource_title.trim();
  const short = /^\p{L}[\p{L}-]*( \p{L}[\p{L}-]*)?$/u.test(name) && !notATopic.test(name);
  return short ? name : concept.title;
}

const host = (url: string | null) => (url ? new URL(url).hostname.replace(/^www\./, "") : "");
const onSite = (name: string, site: string) => name === site || name.endsWith(`.${site}`);

export function isVideo(url: string | null | undefined): boolean {
  const name = host(safeUrl(url));
  return ["3blue1brown.com", "youtube.com", "youtu.be", "vimeo.com"].some((site) => onSite(name, site));
}
/** Who made the resource, or its site name. Empty without a link. */
export function sourceName(url: string | null | undefined): string {
  const name = host(safeUrl(url));
  if (onSite(name, "3blue1brown.com")) return "3Blue1Brown";
  if (name === "developers.google.com") return "Google";
  if (onSite(name, "anthropic.com") || onSite(name, "claude.com")) return "Anthropic";
  return name;
}

const numbers = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** "this week", "last week", "two weeks ago", counted from Monday to Monday. */
export function weeksAgo(date: DateString, today: DateString): string {
  const weeks = Math.max(0, Math.round(daysBetween(weekStart(date), weekStart(today)) / 7));
  return weeks === 0 ? "this week" : weeks === 1 ? "last week" : `${numbers[weeks] ?? weeks} weeks ago`;
}
/** "Feb 8 to 14", or "Feb 22 to Mar 1" across months. */
export function weekRange(today: DateString): string {
  const monday = weekStart(today);
  const sunday = addDays(monday, 6);
  return `${monthDayShort(monday)} to ${monday.slice(0, 7) === sunday.slice(0, 7) ? Number(sunday.slice(8)) : monthDayShort(sunday)}`;
}
/** Ends a sentence once, also when the text already has its own full stop. */
export const sentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);
