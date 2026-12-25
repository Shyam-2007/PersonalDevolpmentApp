/** Calendar dates are "YYYY-MM-DD" text, always as seen in Shyam's timezone. */
export type DateString = string;
export const TIME_ZONE = "America/Los_Angeles";

const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

function localParts(instant: Date) {
  const p = Object.fromEntries(parts.formatToParts(instant).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, minute: +p.minute, second: +p.second };
}

/** The calendar date of an instant, in Los Angeles. */
export const dateOf = (instant: Date | string): DateString => localParts(new Date(instant)).date;

/** Minutes after midnight of an instant, in Los Angeles. */
export function minutesOf(instant: Date | string): number {
  const p = localParts(new Date(instant));
  return p.hour * 60 + p.minute;
}

const asUtc = (date: DateString) => new Date(`${date}T00:00:00Z`);

export function addDays(date: DateString, days: number): DateString {
  const d = asUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b. Negative when b is earlier. */
export const daysBetween = (a: DateString, b: DateString): number =>
  Math.round((asUtc(b).getTime() - asUtc(a).getTime()) / 86_400_000);

/** 0 = Sunday … 6 = Saturday. */
export const weekday = (date: DateString): number => asUtc(date).getUTCDay();

/** The Monday of the date's week. Weeks run Monday to Sunday. */
export const weekStart = (date: DateString): DateString => addDays(date, -((weekday(date) + 6) % 7));

/** `count` dates in a row, starting with `first`. */
export const dateRange = (first: DateString, count: number): DateString[] =>
  Array.from({ length: count }, (_, i) => addDays(first, i));

/** The instant when a Los Angeles clock shows this date and "HH:MM". Handles daylight saving. */
export function instantAt(date: DateString, time: string): Date {
  const wanted = Date.parse(`${date}T${time.slice(0, 5)}:00Z`);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = localParts(new Date(guess));
    const shown = Date.parse(`${p.date}T00:00:00Z`) + (p.hour * 60 + p.minute) * 60_000;
    guess += wanted - shown;
  }
  return new Date(guess);
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });
  return (date: DateString) => f.format(asUtc(date));
};
/** "Friday" */
export const weekdayName = format({ weekday: "long" });
/** "Fri" */
export const weekdayShort = format({ weekday: "short" });
/** "F" */
export const weekdayLetter = format({ weekday: "narrow" });
/** "February 12" */
export const monthDay = format({ month: "long", day: "numeric" });
/** "Feb 12" */
export const monthDayShort = format({ month: "short", day: "numeric" });
/** "Friday, February 12" */
export const longDate = format({ weekday: "long", month: "long", day: "numeric" });
/** "Fri, Feb 12" */
export const mediumDate = format({ weekday: "short", month: "short", day: "numeric" });

/** "10 PM", "8:10 AM" from minutes after midnight. */
export function clock(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return `${h % 12 || 12}${rest ? `:${String(rest).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

/** Minutes after midnight from "22:00" or "22:00:00". */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** "1h 30m", "45m", "2h" */
export function duration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  return h ? (m % 60 ? `${h}h ${m % 60}m` : `${h}h`) : `${m}m`;
}
