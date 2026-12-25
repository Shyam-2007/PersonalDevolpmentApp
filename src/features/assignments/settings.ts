/** Numbers the Assignments page uses. Starter steps are in src/lib/rules/assignments/starter-steps.ts. */
export const canvasSettings = {
  /** Check again by itself when the last check is older than this. */
  checkAfterHours: 6,
  /** After a failed check, wait this long before trying again by itself. */
  retryAfterMinutes: 15,
  timeoutMs: 10_000,
  maxBytes: 10_000_000,
  /** New items already past due by more days than this are not added, so old work does not flood the page. */
  addPastDueDays: 7,
};
export const listSettings = {
  /** Assignments due within this many days show straight away. */
  daysShown: 14,
  finishedPerPage: 20,
  /** Courses with nothing due since this many days ago lose their filter button. */
  courseDays: 60,
};
