/** The one thing to do now on a goal page. Also shown on Home and in the Goals sheet. */
export type NextAction = {
  /** Which rule matched, such as "own-overdue-task". Pages use it to pick the right buttons. */
  key: string;
  title: string;
  detail: string;
  minutes: number | null;
  /** Empty when there is nothing to press. */
  buttonLabel: string | null;
  href: string;
  /** True for "nothing needs you now" and "done for today". The block is then mint. */
  done: boolean;
};
/** value runs from 0 to 1. */
export type Progress = { value: number; text: string };
export type GoalSummary = { next: NextAction; progress: Progress | null };
