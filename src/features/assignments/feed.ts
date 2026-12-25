import ICAL from "ical.js";
import { dateOf, type DateString } from "@/lib/dates";

export type FeedItem = { uid: string; title: string; course: string; dueDate: DateString; url: string | null; description: string };
export type Feed = { items: FeedItem[]; /** Assignments with no usable id or date. */ unreadable: number };

/** Says what went wrong without the feed's address, which is private. */
export class FeedError extends Error {
  constructor(public readonly reason: "address" | "timeout" | "network" | "status" | "size" | "format") {
    super(`Canvas feed: ${reason}`);
  }
}

/** Downloads the feed. Every problem becomes a FeedError, because other errors can contain the address. */
export async function downloadFeed(address: string, { timeoutMs, maxBytes }: { timeoutMs: number; maxBytes: number }): Promise<string> {
  let url: URL;
  try {
    url = new URL(address.trim().replace(/^webcal:/i, "https:"));
  } catch {
    throw new FeedError("address");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new FeedError("address");
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetch(url, { signal, cache: "no-store", headers: { accept: "text/calendar" } });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new FeedError("status");
    }
    const decoder = new TextDecoder();
    let text = "";
    let bytes = 0;
    // Leaving this loop early also stops the download.
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      bytes += chunk.byteLength;
      if (bytes > maxBytes) throw new FeedError("size");
      text += decoder.decode(chunk, { stream: true });
    }
    return text + decoder.decode();
  } catch (error) {
    if (error instanceof FeedError) throw error;
    throw new FeedError(signal.aborted ? "timeout" : "network");
  }
}

/** Reads the assignments out of the feed. Throws a FeedError if it is not a complete calendar. */
export function parseFeed(text: string): Feed {
  let events: ICAL.Component[];
  try {
    const calendar = new ICAL.Component(ICAL.parse(text));
    if (calendar.name !== "vcalendar") throw new Error();
    events = calendar.getAllSubcomponents("vevent");
  } catch {
    throw new FeedError("format");
  }
  const items = new Map<string, FeedItem>();
  let unreadable = 0;
  for (const event of events) {
    const uid = textOf(event, "uid").trim();
    // Canvas also lists calendar events, such as study groups. Those are not classwork.
    if (uid && !uid.toLowerCase().includes("assignment")) continue;
    const dueDate = dateFrom(event);
    if (!uid || !dueDate) {
      unreadable++;
      continue;
    }
    items.set(uid, {
      uid, dueDate, ...splitSummary(toPlainText(textOf(event, "summary"))),
      url: safeUrl(textOf(event, "url")), description: toPlainText(textOf(event, "description")).slice(0, 20_000),
    });
  }
  return { items: [...items.values()], unreadable };
}

function textOf(event: ICAL.Component, name: string): string {
  const value = event.getFirstPropertyValue(name);
  return value === null || value === undefined ? "" : String(value);
}

function dateFrom(event: ICAL.Component): DateString | null {
  try {
    const value = event.getFirstPropertyValue("dtstart");
    if (!(value instanceof ICAL.Time)) return null;
    if (!value.isDate && value.zone === ICAL.Timezone.utcTimezone) return dateOf(value.toJSDate());
    const date = [String(value.year).padStart(4, "0"), String(value.month).padStart(2, "0"), String(value.day).padStart(2, "0")].join("-");
    const real = new Date(`${date}T00:00:00Z`);
    return !Number.isNaN(real.getTime()) && real.toISOString().startsWith(date) ? date : null;
  } catch {
    return null;
  }
}

/** "Essay [draft] [English 110]" is the title "Essay [draft]" in the course "English 110". */
export function splitSummary(summary: string): { title: string; course: string } {
  const text = summary.replace(/\s+/g, " ").trim();
  let start = -1;
  if (text.endsWith("]")) {
    let depth = 0;
    for (let i = text.length - 1; i >= 0; i--) {
      if (text[i] === "]") depth++;
      else if (text[i] === "[" && --depth === 0) { start = i; break; }
    }
  }
  const title = (start < 0 ? text : text.slice(0, start)).trim();
  const course = start < 0 ? "" : text.slice(start + 1, -1).trim();
  return { title: (title || "Untitled assignment").slice(0, 300), course: course.slice(0, 120) };
}

/** The address if it is a normal web link, otherwise null. */
export function safeUrl(text: string | null): string | null {
  if (!text) return null;
  try {
    const url = new URL(text.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

const named: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•", middot: "·", deg: "°", times: "×",
};

/** Takes out HTML and keeps the words and line breaks. */
export function toPlainText(html: string): string {
  return html.slice(0, 200_000)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?(<\/\1\s*>|$)/gi, "")
    .replace(/<!--[\s\S]*?(-->|$)/g, "")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|ul|ol|tr|table|blockquote)\s*>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] !== "#") return named[code.toLowerCase()] ?? whole;
      const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "";
    })
    .replace(/\r\n?/g, "\n")
    // The database cannot store some control characters.
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
