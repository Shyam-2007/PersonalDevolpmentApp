import { addDays, type DateString } from "@/lib/dates";

/** True for a real calendar date written as YYYY-MM-DD. February 30 is not one. */
export const isDate = (value: unknown): value is DateString =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && addDays(value, 0) === value;

/** The day to show. A missing, wrong or future date means today. */
export const dayToShow = (value: unknown, today: DateString): DateString => (isDate(value) && value < today ? value : today);
