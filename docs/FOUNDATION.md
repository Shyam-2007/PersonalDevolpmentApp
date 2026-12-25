# The shared foundation: a guide for page builders

Read `docs/PLAN.md` first. This file says what already exists, so nobody builds it twice.
Do not edit anything listed here. If something is missing or wrong, work around it and tell the lead.

## Working setup

- In your worktree: `npm ci`, then use your own port for everything: `PORT=31xx npm run screenshot -- e2e/<your-file>.spec.ts`. Playwright starts the site and a fake Canvas feed (on PORT + 1000) itself.
- Everyone shares one practice database. Never run `db:reset`, `db:stop` or `db:start`. Every test makes its own new user.
- Other builders use the same Mac, so keep Playwright at `WORKERS=2` and stop servers you started when you finish.
- You may add your own files in `e2e/`, named `<your-page>*.spec.ts`, besides the folders in your row of section 12b.
- Unit tests sit next to the code as `*.test.ts` and run with `npm test`. For a component test, put `// @vitest-environment jsdom` on line 1.
- Next.js 16 differs from older versions: `params` and `searchParams` are promises, and docs are in `node_modules/next/dist/docs/`.

## Time

- Server code: `const { today, minutes, instant } = await getNow()` from `@/lib/dates/now`. **Never `new Date()` for "now" in server code or rules**, because tests set the clock.
- Browser code gets `today` as a prop. Only a running timer may read the browser's clock.
- `@/lib/dates` has pure helpers: `addDays`, `daysBetween`, `weekStart`, `dateRange`, `instantAt`, `dateOf`, `minutesOf`, `clock`, `duration`, `mediumDate` and more. Dates are "YYYY-MM-DD" text.

## Data

- All tables exist, typed in `src/lib/db/types.ts`. Look at `supabase/migrations/20261225000100_tables.sql` for columns and comments. `Row<"books">` from `@/lib/db/rows` is a row type.
- `const { db, userId } = await requireUser()` from `@/lib/db/server`, in pages and in **every** server action. `user_id` fills itself in on insert, and row level security limits everything to the signed-in user.
- Check every result: `.then(must)` for data that has to exist, `.then(check)` for writes and maybe-missing rows, both from `@/lib/db/result`. A query returns at most 1,000 rows, so filter by date.
- When inserting several rows whose keys differ, pass `{ defaultToNull: false }`.
- Server actions return `runAction(async () => { … })`, validate their input, throw `new UserError("Plain words")` for problems Shyam can fix, and call `revalidatePath("/", "layout")` after writing, since Home and the Goals sheet show the same data.
- A new account already has: a target, sleep goal, study and goal settings, eight officers without names, seven templates, 13 AI concepts, the first AI project and four books.

## Loaders and rules

- `src/lib/rules/<page>/types.ts` holds input and output types, `index.ts` the functions you fill in. Keep the exported names and signatures: Home, the Goals sheet and the loaders call them. You may add more functions and files. No database calls in there.
- `@/lib/goals`: `loadHonors()`, `loadAi()`, `loadPhilosophy()` return exactly the input your summarize function takes, so pages can use the same call. `loadWeek()` returns `{ week, settings }` for `<WeekRow>`.
- `@/lib/plan`: `loadPlan()` for the assignments plan (it spreads again on the first visit of a day), `respread(db)` after a sync, edit or tick.
- `NextAction.key` names the rule that matched. Use it to pick the buttons.

## Components

| Import from `@/components/…` | What |
| --- | --- |
| `ui/page` | `Page`, `Columns`, `Column` (1, 2 or 3 columns by width) |
| `shell/page-header` | `PageHeader` (with optional back button), `GoalHeader` (title that opens Goals, plus tabs), `PhysiqueHeader` |
| `ui/card` | `Card`, `PastelCard`, `CardHeader`, `EmptyState`, `Skeleton` |
| `ui/button` | `Button`, `ButtonLink`, `IconButton`. Variants: `quiet`, `primary`, `onPastel`, `outline`, `plain` |
| `ui/fields` | `TextInput`, `NumberInput`, `SelectInput`, `TextArea`, `AutoSaveTextArea` |
| `ui/sheet` | `Sheet`: bottom sheet with close, Escape and the "throw away?" question built in |
| `ui/tick-row`, `ui/chips`, `ui/tag`, `ui/tabs`, `ui/progress-bar`, `ui/bar-chart`, `ui/icon` | As named |
| `ui/use-save`, `ui/form-error` | Run a server action from a form and show its error |
| `ui/notice` | `useNotice()`: short message with optional Undo |
| `goals/next-action`, `goals/week-row` | The top block and the week row on the three goal pages |

Colors are Tailwind classes named after the tokens in section 5: `bg-card`, `text-muted`, `bg-peach`, `text-on-pastel-muted`. Sizes: `text-title`, `text-huge`, `text-mid`, `text-head`, `text-body`, `text-small`. Corners: `rounded-card`, `rounded-button`, `rounded-field`.

The + button and the "Log something" sheet go to these addresses. The page that owns one opens the matching form, then drops the query when it closes:
`/physique/food?add=1`, `/physique?log=water`, `/physique?log=weight`, `/physique/workout`, `/?log=sleep`, `/assignments#today`, `/philosophy?log=pages`, `/philosophy/ideas?new=idea`, `/honors/board?new=task`.

- `assignments` and `physique` pages are finished: read them as examples of how pages, actions and tests are written here.
- `screenshot()` already makes the window as tall as the page, so the bar sits at the end.

## Tests and pictures

- `signInAs(page, "food")` in `e2e/test-user.ts` makes a new user with sample data from `supabase/seed/sample.ts`, signs in, and sets the clock to 5 PM on Friday, February 12, 2027, the day in the mockups. `{ sample: false }` is a first visit, `{ now }` another time. It returns `db` for reading or adding rows.
- `screenshot(page, "food-main")` saves `docs/screenshots/food-main.png`. `laptop` and `expectNoSidewaysScroll(page)` are for the 1280-pixel check.
- Compare each picture with its mockup by opening both files. Mockup pages in `docs/mockups/html/` have exact sizes.
