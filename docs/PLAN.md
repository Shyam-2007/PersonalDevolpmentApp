# Personal Development App: shared build plan

Status: **planning. Do not build until Shyam says to start.** Last updated 2026-12-25.

This one file is the source of truth for every planning thread and for Claude Code. Each fact lives in one place here.
Labels: **DECIDED** = Shyam chose it. **PROPOSED** = a suggestion Shyam has not confirmed. **OPEN** = needs Shyam's answer.

## 1. Who edits what

| Section | Kept up to date by |
| --- | --- |
| 2 to 7 and 12 to 13 (shared parts) | Thread "Plan lean physique goal" |
| 8 Physique | Thread "Plan lean physique goal" |
| 3, Home part only | Thread "Design the home screen" |
| 9 Assignments | Thread "Plan assignments page" |
| 10 Honors Club, AI, Philosophy | Thread "Plan Honors, AI, philosophy pages" |
| Screens and mockups in 9 and 10, "Moving around" in 5 | Thread "Design the remaining pages" |

Rules for planning threads: re-read the file just before editing, change only your own section, and keep the labels honest. If your page needs a new table or shared component, add it to section 6 or 7 with your page's name beside it.

Never write secrets here: the Canvas feed link, API keys and passwords appear only as setting names. Keep physique photos out too.

## 2. What we are building

A private web app for one person, Shyam. It tracks daily life so nothing slips, and moves four long-term goals forward. **DECIDED**

- It runs on Shyam's own website, not inside Claude.
- Each goal has its own page in one app.
- Long-term goals: a lean physique, AI knowledge, philosophy through reading books, and succeeding as Honors Club President. Classwork has its own page as well.
- Logging should take under two minutes a day. **PROPOSED**
- Reachable from anywhere, designed for the phone first, and it must also work on a laptop. **DECIDED**
- Shyam is learning while building, so explain what was built and why in plain words after each step.

## 3. Pages and status

| Page | Route | Folder it owns | Status |
| --- | --- | --- | --- |
| Home | `/` | `src/features/home` | Layout DECIDED, picture in `mockups/home.png`. Details below |
| Physique | `/physique` | `src/features/physique` | Planned, section 8 |
| Assignments | `/assignments` | `src/features/assignments` | Planned, section 9. Pictures `mockups/assignments*.png` |
| AI learning | `/ai` | `src/features/ai-learning` | Features decided, details proposed, section 10b. Pictures `mockups/ai-*.png` |
| Philosophy | `/philosophy` | `src/features/philosophy` | Features decided, details proposed, section 10c. Pictures `mockups/philosophy-*.png` |
| Honors Club | `/honors` | `src/features/honors` | Features decided, details proposed, section 10a. Pictures `mockups/honors-*.png` |

Do not build anything marked "To come".

**Home layout (DECIDED by Shyam, 2026-12-25).** Match `mockups/home.png` (in the build folder: `docs/mockups/home.png`). Its numbers and assignments are made up. The rules in the last column are PROPOSED.

| Order | Block | Shows | Rules |
| --- | --- | --- | --- |
| 1 | Classwork left today, large yellow block | Time left, steps done, stop time, today's steps with ticks | Steps planned for today from section 9. Ticking one here ticks it on the Assignments page. Shows section 9's "does not fit" warning when there is one |
| 2 | Calories | Circle, percent of target in the middle, total below it, grams and grams left for carbs, protein and fat | The filled part is calories eaten ÷ target. It is split by each macro's share of energy (carbs and protein 4 kcal per gram, fat 9). Gray is what is left. Over target, the circle stays full and the text says how far over |
| 3 | Water, blue, and next workout, mint | Ounces and a + 8 oz button; template name, workouts this week and Start | Water has undo, as in section 8. Never call an unlogged workout missed |
| 4 | Weight | 7-day average, change this week and since the start of the graph's range, graph | Line = 7-day average, faint dots = single weigh-ins. The scale fits the data and does not start at zero |
| 5 | Sleep | Last night, 7-day average, one bar per night from bedtime to wake time | The shaded band is the goal, shown from 2027-02-01. A night with no log shows a dash |
| 6 | Past 7 days and next 7 days, side by side | Calories per day against the target; classwork minutes per day against the daily limit | The calorie average leaves out today, because it is unfinished, and days with no food logged. The classwork chart highlights the busiest day |
| 7 | Next for your goals | One row each for Honors Club, AI and Philosophy: next action and one progress bar | Next actions come from the rules in section 10. Progress: the first active term goal, concepts explained, pages read in the current book |

- The arrow on a block opens its full page. A goal row opens that goal's page.
- Bottom bar on Home: Home, Physique, a + button to log something, Classes, Goals. **PROPOSED**
- A block with no data yet says what to log first, with a button to do it. Never draw an empty or made-up graph.
- Every graph also has a text summary for screen readers. Tapping a point or bar shows its exact value.
- On a laptop, the same blocks sit in two or three columns, with classwork and calories first. **PROPOSED**, not drawn yet.
- Home stores only sleep. It reads everything else from the other pages' tables through the database, and gets next actions, warnings and progress from the shared rules in `src/lib/rules`. It never imports another page's `features` folder.
- Done when: a phone-size screenshot matches the mockup, every number comes from saved logs, and tests cover the circle's split, going over target, averages with missing days, and an account with no data.

**Sleep tracker on Home (DECIDED that it lives here, details PROPOSED):**

- Each morning, one card asks when Shyam went to sleep and woke up. It takes two taps to accept the last times or change them.
- A sleep belongs to the date Shyam woke up. Times after midnight must work, such as asleep 4:00 AM, awake 11:00 AM.
- It shows hours slept, the 7-day average, and bedtimes for the last 7 days, so drift is easy to see.
- A missed day stays blank. It is never counted as zero hours or shown as a failure.
- **DECIDED by Shyam (2026-12-25):** for spring semester, asleep at 10:30 PM and awake at 6:30 AM, which is 8 hours. It starts with the semester on 2027-02-01. Before that date, sleep is logged but not compared with a goal.
- **DECIDED by Shyam (2026-12-25):** Home is mostly analytics: a weight graph, a calorie circle split by carbs, protein and fat with total calories below it, the assignment to-do list, and key items from other pages. Layout below.
- Done when: tests cover a sleep that crosses midnight, one that starts after midnight, and a blank day.

## 4. Technology

| Part | Choice | State |
| --- | --- | --- |
| App | Next.js (App Router) with TypeScript | PROPOSED |
| Styling | Tailwind CSS, using the design tokens in section 5 | PROPOSED |
| Database, login, private photo storage | Supabase | DECIDED |
| Hosting | Reachable from anywhere is DECIDED. Vercel is the suggested host | PROPOSED |
| Food photo AI | Swappable provider: Gemini first, Ollama on Shyam's Mac as backup | DECIDED |
| Tests | Vitest for rules and calculations, Playwright for the screenshot check in section 12c | PROPOSED |

Check the current official docs before installing or configuring anything, because versions and setting names change.

Notes:

- Use Shyam's existing Supabase project (US East, free plan, no tables yet). Do not create another.
- Supabase's free plan pauses a project after a period without use and has no automatic backups, so the app needs an export button.
- The hosted site cannot reach Ollama on the Mac, so there the backup for Gemini is food search. Ollama works only when the app itself runs on that Mac.

### Settings (environment variables)

During the overnight run, `.env.local` holds only the practice database's local settings. Real values go into Vercel's settings page when the site goes live, section 12g. `.env.local` is never committed. Commit `.env.example` with names only.

| Name | Used for |
| --- | --- |
| Supabase URL and keys | Use the names in Supabase's current docs |
| `CANVAS_FEED_URL` | Private calendar feed, read on the server only |
| `GEMINI_API_KEY` | Food photos, server only |
| `FOOD_AI_PROVIDER` | `gemini`, `ollama` or `off` |
| `OLLAMA_URL` | Local Ollama address |

## 5. Design: "Tiles"

**DECIDED** for Home, Physique, Honors Club, AI and Philosophy. **PROPOSED** for every other page, so the app looks like one thing.
Mockups (private to Shyam, option C, so Claude Code needs exported pictures of them in `docs/mockups/`): https://claude.ai/artifact/1Qs5zhkgwuxvqPCdv4YA12

| Token | Value | Use |
| --- | --- | --- |
| `bg` | `#151616` | Page background |
| `card` | `#222424` | Cards, bottom bar |
| `input` | `#303333` | Fields, empty tracks, quiet buttons |
| `text` | `#f4f4f0` | Main text |
| `muted` | `#b0b4b0` | Secondary text on dark |
| `peach` | `#f6c7ae` | Calories, main button, active tab |
| `lilac` | `#d2c5f3` | Protein |
| `mint` | `#bfe0c2` | Workouts, carbs, done states |
| `yellow` | `#f3e0a2` | Suggestions, fat |
| `blue` | `#b4d8f2` | Water, rest timer |
| `on-pastel` | `#1c1d1c` | Main text on any pastel |
| `on-pastel-muted` | `#3d403c` | Secondary text on any pastel |

- Chart colors for carbs, protein and fat, used in the Home circle and bars: `chart-carbs` `#8fe0b0`, `chart-protein` `#a585f2`, `chart-fat` `#e8a02e`. They are stronger than the pastels because `mint` and `yellow` are too alike side by side. Always put the name beside the color. **DECIDED** for Home
- Classwork uses `yellow` on Home. Sleep uses `lilac`, weight uses `peach`.
- Font: Outfit, weights 400 to 700. Page title 28px, big number 62px, card title 17px, body 15px, small 13px.
- Corners: cards 28px, buttons 14px, input boxes 12px. Gap between cards 12px, page side padding 16px.
- One or two large pastel blocks carry the most important number on a screen. Everything else stays dark.
- Every tappable thing is at least 44px. Text contrast is at least 4.5:1. Never show meaning by color alone.
- Icons are simple line icons. No emoji, no ads, and no artwork copied from Strong, Cronometer or any other app.
- Respect the reduced-motion setting.
- Bottom bar inside Physique: Today, Food, a large + button, Workout, Check-in.
- Block colors: Assignments `yellow`, Honors Club `lilac`, AI `blue`, Philosophy `mint`. A finished or "nothing to do" block is always `mint`. The main button on a dark card is `peach`. The button on a pastel block is `on-pastel` with text in the block's color.
- Errors use a `peach` border, an icon or message, and plain words. No red.
- Loading shows card shapes in place, with no spinner.

**Where the pictures are.** In the build folder they are in `docs/mockups/`. The Assignments, Honors Club, AI, Philosophy and sheet pictures also have their source page in `docs/mockups/html/`, with the shared `mockup.css`. Read those for exact spacing and sizes. They are reference pictures, not code to copy into the app. All names, dates and numbers in them are made up.

- Phone pictures are 390 px wide at 2x. They show the whole page with the bottom bar at the end. In the app, the bar stays fixed to the bottom of the screen and the page has enough space under it.
- `*-laptop.png` is 1280 px wide at 1.5x. `*-states.png` holds labelled single blocks at 1.5x, each 358 px wide. A state replaces the block with the same job on the normal screen.

**Moving around (PROPOSED, applies to every page):**

- The main bottom bar is Home, Physique, +, Classes, Goals. It shows everywhere except inside Physique, which keeps its own bar.
- **Goals** opens a sheet with Honors Club, AI and Philosophy, each with its next action and progress: `goals-sheet.png`. It uses the same next actions as Home.
- **+** opens "Log something": `log-sheet.png`. Food, Water, Workout and Weight open Physique. Sleep opens the Home sleep card. Class step opens Assignments at today's steps. Pages read, Idea and Club task open their form. Inside Physique, + keeps opening the food choices from section 8.
- Honors Club, AI and Philosophy have a row of tabs under the title. Tapping their title, which has a small down arrow, opens the Goals sheet.
- Physique titles get the same down arrow. It opens a list of Home, Classes, Honors Club, AI and Philosophy, so there is always a way out of its own bar.
- Each tab has its own address, such as `/honors/board`, so Back works and a refresh stays put.
- **From 1024 px wide**, the bottom bar becomes a 96 px bar on the left with the same five items, on every page including Physique, whose own four screens become tabs under the title. Blocks sit in three equal columns with 16 px gaps. From 700 to 1023 px, keep the bottom bar and use two columns. Sheets become a centered box 420 px wide.
- Forms open in a sheet from the bottom. Close with the X, a tap outside or Escape. If something was typed, ask before throwing it away.

## 6. Shared foundation (built first, by one agent)

Page builders use these and do not edit them.

| Piece | Location | What it does |
| --- | --- | --- |
| Design tokens and font | `src/styles` | Section 5 as Tailwind theme values |
| Basic components | `src/components/ui` | Card, PastelCard, Button, IconButton, ProgressBar, NumberInput, Sheet, EmptyState, TickRow, Tabs, FilterChips, Tag, TextArea that saves as you type, small bar chart |
| App shell | `src/app/layout.tsx`, `src/components/shell` | Login check, page switcher, bottom bar, left bar on laptops, Goals sheet, "Log something" sheet. Rules under "Moving around" in section 5 |
| Database access | `src/lib/db` | Server client and generated types |
| Dates | `src/lib/dates` | "Today" in America/Los_Angeles. Never use the server's date |
| Weekly time budget (Honors Club, AI, Philosophy) | `src/lib/time-budget` | Says if a week is normal or heavy, and each page's minutes. Rules in section 10. It takes "does not fit" as an input, because the Assignments page fills that rule in later |
| Shared rules | `src/lib/rules` | One folder per page for pure calculations that Home also needs, such as next action, the "does not fit" warning and check-in results. The foundation creates the folders and their input and output types. Each page's builder fills in its own |
| Migrations | `supabase/migrations` | Every table in section 7 |
| Sample data | `supabase/seed` | Clearly fake data for development, plus the food and exercise lists |
| Page stubs | One per planned route | So links work before pages are finished |

Security rules:

- Every table has row level security, so a signed-in user reads and writes only their own rows. Food and exercise lists are read-only.
- Photos live in private storage and open only through short-lived signed links. The database stores the path, not the picture.
- New sign-ups are turned off after Shyam's account exists.
- Secret keys never reach browser code.
- The code repository is private.

## 7. Data

Every personal table also has `id`, `user_id`, `created_at` and `updated_at`. Weights are in lbs, food amounts in grams, water in fluid ounces. Dates are calendar dates in Shyam's timezone.

| Table | Main columns | Used by |
| --- | --- | --- |
| `profile` | timezone, height, birth year | Shared |
| `targets` | start_date, calories, protein_g, carbs_g, fat_g, water_oz, phase, reason | Physique |
| `foods` | name, unit, unit_grams, kcal, protein, carbs, fat (per 100 g), source, owner (empty = shared list) | Physique |
| `saved_meals`, `saved_meal_items` | name; food, grams | Physique |
| `food_logs` | date, meal, food, grams, copied nutrition totals, entry method | Physique |
| `water_logs` | date, ounces | Physique |
| `exercises` | name, primary_muscles, secondary_muscles, equipment | Physique |
| `templates`, `template_items` | name; exercise, order, sets, rep range, rest seconds | Physique |
| `workouts` | date, template, started_at, finished_at, notes | Physique |
| `workout_sets` | workout, exercise, set number, weight, reps, done | Physique |
| `body_weights` | date, weight | Physique |
| `sleep_logs` | wake_date (unique per user), asleep_at, awake_at | Home |
| `sleep_goals` | start_date, bedtime, wake_time | Home |
| `check_ins` | period, waist, energy, hunger, sleep, pain, notes, suggestion, reason, decision | Physique |
| `progress_photos` | check-in, angle, storage path | Physique |
| `assignments` | feed_uid (unique per user, empty when added by hand), title, course, due_date, url, description, done_at, last_seen_at, ask_again_on | Assignments |
| `assignment_steps` | assignment, order, title, minutes, planned_date, moved_by_hand, done_at | Assignments |
| `study_settings` | daily_cap_minutes, stop_time, last_synced_at | Assignments |
| `goal_settings` | weekly_budget_minutes, club_minutes, ai_minutes, philosophy_minutes, heavy_daily_minutes, pages_per_day | Honors Club, AI, Philosophy |
| `week_modes` | week_start (unique per user), mode (normal or heavy), set_by_hand | Honors Club, AI, Philosophy |
| `club_goals` | term, title, target_number (empty = done or not done), current_number, unit, done_at, order, snoozed_until | Honors Club |
| `club_people` | name (can be empty), role, lead (another person, empty for the four leads), active | Honors Club |
| `club_events` | title, date, budget, spent, notes | Honors Club |
| `club_meetings` | date, agenda, notes | Honors Club |
| `club_tasks` | title, owner_kind (me, person or unassigned), person, due_date, event, meeting, goal, done_at, keep_until | Honors Club |
| `club_reviews` | week_start, moved, stuck, hand_off | Honors Club |
| `club_handover_notes` | event, title, worked, change, details | Honors Club |
| `ai_concepts` | stage, order, title, resource_title, resource_url, try_this, status, started_on, resource_done_at, tried_at, review_on | AI |
| `ai_explanations` | concept, date, text, result (clear, not yet, or empty while it is a draft) | AI |
| `ai_projects` | title, goal, status, monthly, started_on, finished_on, latest_note, built, broke, learned, url | AI |
| `books` | title, author, order, status, total_pages, started_on, finished_on, url | Philosophy |
| `reading_logs` | book, date, from_page, to_page, minutes | Philosophy |
| `idea_cards` | book, quote, page, meaning, stance (agree, disagree or unsure), why | Philosophy |
| `book_responses` | book, claim, argument, best_reply | Philosophy |
| `practices` | idea card, start_date, days_done, reflection | Philosophy |

- `targets` is a history: a change adds a new row, so old days keep the target they had.
- `food_logs` copies the nutrition numbers, so fixing a food later does not rewrite past days.

Starter data sits next to this file in `data/`:

- `foods.json`: 910 foods. Each row is `[name, unit, unit grams, kcal, protein, carbs, fat, source]`, with nutrition per 100 g. 65 are approximate standard foods (`s`). 845 come from the [Indian Nutrient Databank](https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-). Entries with implausible fat values were already removed. No data licence was found for the databank, so keep it to private, personal use.
- Added 2026-12-25, not in `foods.json`: 4,877 everyday foods from the USDA's survey food list (FNDDS 2021-2023, public domain), in `supabase/migrations/20261225000400_usda_foods.sql`. Their `source` is `usda`.
- `exercises.json`: 776 exercises. Each row is `[id, name, primary muscles, secondary muscles, equipment]`, from the public domain [free-exercise-db](https://github.com/yuhonas/free-exercise-db).

## 8. Physique page

Full reasoning and sources (private to Shyam, not needed to build): https://claude.ai/artifact/46ioHhceieWV1WWQxgdvb2

**Current phase, DECIDED:** body recomp. Stay lean, lean out more, avoid gaining fat. Building toward 190 lbs under 14% body fat is a later phase that starts only when Shyam chooses it.

### Starting targets (PROPOSED, editable in the app)

| Daily target | Value |
| --- | --- |
| Calories | 2,650 kcal |
| Protein | 180 g (range 170 to 190) |
| Carbs | 300 g |
| Fat | 80 g |
| Water | 100 oz |

Shyam estimates eating about 2,800 kcal a day now, without close tracking. 2,650 is a small step down from that. The first two weeks of real logs replace the estimate, so take the first check-in seriously even if it changes nothing.

Weekly pace: lose 0.25 to 0.5% of body weight. Calories never go below 2,400 or above 2,900 in this phase.

### Today

- Calories left, protein, water, carbs, fat, next workout, and a quick weight entry.
- Water adds 8 oz per tap, with undo.
- Done when: every number comes from saved logs, and adding food or water updates it straight away.

### Food

- Four ways to add: search, barcode, saved meals and photo. **DECIDED:** photo comes after search works, so leave its button out until then. The + button opens the same choices.
- Search covers the food list and Shyam's own foods. Pick a food, set the portion in units or grams, choose a meal.
- Meals: Breakfast, Lunch, Snack, Dinner. Each can be opened, edited and deleted, and past days can be viewed.
- Photo flow: AI names each dish and suggests portions, Shyam corrects the portion and the oil, then the database supplies the nutrition. **The AI identifies; the database does the numbers.** Nothing is saved before Shyam confirms.
- Barcode uses [Open Food Facts](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/) and shows the values for checking before saving.
- AI adapter in `src/features/physique/food/ai`: `identifyFood(photo, note)` returns `[{ name, estimatedGrams, confidence }]`. Each provider is one file, and changing provider changes one setting.
- Tell Shyam on screen that Gemini's free tier may use or review food photos. Physique photos are never sent to any AI.
- If the AI fails or is off, search still works.
- Done when: a four-item breakfast can be logged from search, totals match the food list, and saved meals log in one tap.

### Workout

- Start from a template or an empty workout. Shyam's current templates are Arms, Chest Back and Legs.
- Each exercise shows set number, previous result, weight, reps and a done tick. Ticking starts a rest timer, 2:00 by default.
- Exercise search by name, with filters for muscle and equipment. It shows target muscles.
- Weekly sets per muscle: each finished set counts 1 for primary muscles and 0.5 for secondary. Goal: 8 to 10 for main muscles.
- Progression hint: when every set reaches the top of its rep range, suggest 2.5 to 5 lbs more next time.
- History shows past workouts and personal records.
- A half-finished workout survives a page refresh or a lost connection.
- Some past workouts were never logged, so an empty gap must not be shown as missed training.
- Suggested base week, offered as extra templates (sets × reps):

  | Template | Exercises |
  | --- | --- |
  | Upper A | Bench press 3 × 5–8, row 3 × 6–10, incline dumbbell press 3 × 8–12, lat pulldown 2 × 8–12, lateral raise 3 × 12–20, curl 2 × 10–15 |
  | Lower A | Squat 3 × 5–8, Romanian deadlift 3 × 6–10, leg press 2 × 10–15, leg curl 2 × 10–15, calf raise 3 × 10–15, abs 2 × 10–15 |
  | Upper B | Overhead press 3 × 6–10, pull-up 3 × 6–10, machine chest press 3 × 8–12, cable row 2 × 10–12, lateral raise 3 × 12–20, triceps pushdown 3 × 10–15, curl 2 × 10–15 |
  | Lower B | Leg press 3 × 8–12, hip thrust 2 × 8–12, leg curl 3 × 10–15, leg extension 2 × 12–15, calf raise 3 × 10–15, abs 2 × 10–15 |

- Later: import Shyam's Strong export. **PROPOSED**
- Done when: a full workout can be logged on a phone, and next time the previous numbers appear.

### Check-in, every 2 weeks

Filled in from logs: average weight and change, average calories and protein, days logged, best main lifts, weekly sets, workouts done.
Asked: waist at the navel, front, side and back photos, energy, hunger and sleep (1 to 5), pain, anything unusual.

**Who decides:** fixed rules set the number, AI may only comment, and Shyam accepts or rejects. No target changes without Shyam's tap.

Weekly weight change = (average of the last 7 days − average of the 7 days before) ÷ the earlier average. Apply the first rule that matches:

| Order | If | Then |
| --- | --- | --- |
| 1 | Fewer than 10 of 14 days have food logged, or either week has under 3 weigh-ins | Keep calories, suggest better logging |
| 2 | Pain reported, or 2 or more main lifts down over 5% | Keep calories, suggest a lighter week |
| 3 | Losing more than 0.5% a week | Add 150 kcal, up to 2,900 |
| 4 | Losing 0.25 to 0.5% a week | Keep everything |
| 5 | Losing less than 0.25%, and waist down 0.25 inch or more | Keep everything, the recomp is working |
| 6 | Losing less than 0.25%, and waist not down | Remove 150 kcal, not below 2,400 |

- A main lift is compared by its best set, using weight × (1 + reps ÷ 30).
- A calorie change adjusts carbs first. Protein stays the same.
- Separately, a lift stuck for 3 or more sessions suggests 1 to 2 more weekly sets for that muscle.
- "Lean enough" is Shyam's choice. A button moves calories to maintenance, about 2,900.
- The first-check thresholds (3 weigh-ins, 5%, 0.25 inch) are planning judgements, so keep them in one settings file.
- "Copy for Claude" copies a plain-text summary with no photos, for Shyam to discuss in a separate Claude chat. **PROPOSED**
- An optional built-in AI comment comes later. **PROPOSED**
- Done when: each rule has a test, and accepting creates a new `targets` row while rejecting changes nothing.

This is general guidance for a healthy adult, not medical advice.

## 9. Assignments page

**DECIDED by Shyam:** classwork only. Canvas access tokens are blocked by the school, so submission status is not available. Winter intersession is running now, and spring starts 2027-02-01.

**The problem to solve:** Shyam procrastinates, too much lands on one day, late nights lead to burnout, and the next week suffers. So the page leads with what to do today, not a list of due dates.

**DECIDED by Shyam (2026-12-25):** the page is a to-do list that Shyam marks off by hand, and each assignment is split into smaller tasks.

**DECIDED by Shyam (2026-12-25), starting values editable in the app:**

- The small steps are spread automatically over the days before the work is due.
- Daily limit: 150 minutes. Nothing is planned after 10 PM.
- Reminders show only on the site.

**PROPOSED details:**

- The server reads the Canvas calendar feed to fill the list.
- It aims to finish a day early when there is room.
- Missed steps are spread out again instead of all landing on the next day.
- If the work cannot fit, it warns early.

**Screens.** Shyam asked Claude to design these without a review round (2026-12-25), so build them as drawn.

| Picture | Screen |
| --- | --- |
| `assignments.png` | Main page, whole length |
| `assignment-detail.png` | One assignment, at `/assignments/[id]`. "Edit step" opens only after tapping the three dots on a step |
| `assignments-states.png` | Work does not fit, all done, nothing today, past the stop time, first visit, Canvas unreachable, empty filter, loading, study settings |
| `assignments-laptop.png` | Laptop: today, then the week, then all assignments |

**Main page, top to bottom:**

- One large yellow block: time left today, minutes done out of minutes planned, the stop time, and the next step with a Done button. The next step is the first unfinished one in the list below.
- Today's steps, each with a tick, its assignment, its due day and its minutes. Finished ones stay in place, crossed out. A tick can be undone by tapping again.
- Right under the yellow block, a warning only when work does not fit, naming the assignment and the minutes that are over. "Shorten a step" and "Move a step" both open that assignment's steps. Moving a step by hand may go over the limit, and the week chart then shows it.
- "Did you turn this in?" for past-due items that are not marked finished, because the feed cannot tell. "Yes, it's in" finishes the assignment. "Not yet" keeps its steps in the plan and asks again the next day. Show one at a time, with "1 of 3" when there are more. Hide the block when there are none.
- The next 7 days as small bars of planned minutes with a dashed line at the daily limit, so a pile-up is visible early. The fullest day is picked at first, and its steps are listed below. Tapping another day picks that one. "Change" opens study settings.
- All assignments by due date, with a course filter and steps done. Show the next 14 days, then "Show later ones". Finished ones are behind the last row. Opening one shows its steps, instructions and Canvas link.
- The button at the top right checks Canvas now. The line under the title says when it last worked.

**Other behavior (PROPOSED):**

- Marking an assignment finished also ticks its remaining steps, so they leave the plan. Undoing it brings those steps back.
- When every step is ticked, ask "Turned in?" on the detail page. Do not finish it silently.
- An assignment can be added by hand with a title, course and due date. It works the same way but has no Canvas link.
- "Do one from tomorrow" moves the first step of the next day to today, and counts as moved by hand.
- Pure rules go in `src/lib/rules/assignments`, because Home and the weekly budget use them too: spreading the steps, today's summary (minutes left, done, planned, next step), minutes per day for the next 7 days, and the "does not fit" warning. No database calls in there.

**Steps (PROPOSED):** a new assignment gets starter steps from its title, and Shyam can edit, add or delete them. The minutes are first guesses, kept in one settings file.

| Title contains | Starter steps |
| --- | --- |
| Homework | First few questions 25 min, the rest 35 min |
| Quiz | Review the chapter 25 min, take the quiz 30 min |
| Discussion | Read the prompt and take notes 15 min, write the post 30 min |
| Anything else | Start it 25 min, finish it 35 min |

**Spreading rule (the exact steps are PROPOSED):**

1. Take unfinished steps, earliest due date first, keeping each assignment's steps in order.
2. The target day is the day before the due date, or the due date itself if that is all that is left.
3. Put each step on the earliest day from today to the target day that has room under the daily limit.
4. If none has room, try the due date. If that is full too, show the warning and never go over the limit silently.
5. Run it again after a sync, an edit or a tick, and on the first visit of a new day. Finished steps and steps Shyam moved by hand stay put, unless a hand-moved day has passed.
6. After the stop time, today has no room left.

**Feed details:**

- Fields: UID (stable, the sync key), SUMMARY as "title [course]", DTSTART (a date with no time), URL, and DESCRIPTION, which is often empty.
- It covers 30 days back and 366 days ahead, up to 1,000 items. Check it again after spring enrolment.
- Long lines in the feed are wrapped, so read it with a calendar (iCalendar) library, not by splitting lines.
- Show descriptions as plain text, or clean the HTML first.
- If a due date changes in Canvas, update it and spread the steps again.
- If a sync fails, keep the saved data and show when it last worked.
- A sync never overwrites ticks, steps or time estimates.
- An item missing from the feed is never deleted, because it may only be older than 30 days.
- Do not use third-party sites that need the Canvas password.

**Later:** phone notifications may be added. Shyam also wants to fix their sleep schedule, so the stop time matters.

**Done when:** syncing twice creates no duplicates and keeps ticks, and tests cover spreading, re-spreading and the "does not fit" warning.

## 10. Honors Club, AI and Philosophy pages

**DECIDED by Shyam (2026-12-25):** all three pages, every feature listed under "Features" below, one next action at the top of each page, the Tiles style, and a weekly time budget shared with classes.
**Also DECIDED (2026-12-25):** the weekly budget numbers in the table below, and Shyam's three aims as Honors Club President in 10a.
**PROPOSED:** the other rules, numbers, screens, tables and starter content, which were worked out afterwards. Numbers live in `goal_settings` and can be edited in the app.

### Shared by all three pages

- **Pictures:** every screen below has one, named in its section. Shyam asked Claude to design these without a review round (2026-12-25), so build them as drawn.
- **Tabs:** the names under "Screens" are the tabs under the page title. The first tab opens by default.
- **Week row:** "Normal week" or "Heavy week" sits at the end of each page's first tab. "Change" opens the form in `honors-states.png`, which edits this week's mode and `goal_settings`. The same form is used on all three pages.
- **Where rules go:** next action and progress for each page go in `src/lib/rules/honors`, `src/lib/rules/ai-learning` and `src/lib/rules/philosophy`, because Home and the Goals sheet show them too. Each returns a title, a detail line, minutes, a button label and a link, plus one progress value with its text. No database calls in there.
- **Next action:** one large pastel block names a single thing to do now, with its minutes and a button that opens it. Each page has a short ordered list of rules, and the first match wins. Everything else on the page stays dark.
- **Logging stays small:** a tick, a number or a few sentences. Long writing is optional except the one-page response.
- **Missed days:** nothing piles up. The page shows the next action again and never a count of missed days.

**Weekly time budget.** The aim is that these goals never cause another classwork pile-up.

| Starting value (DECIDED) | Minutes a week |
| --- | --- |
| Whole budget, classes included | 1,050 (2.5 hours × 7, the same as section 9's daily limit) |
| Honors Club, including the 15-minute review | 90 |
| AI, normal week | 150 |
| Philosophy, normal week | 140 (about 20 a day for 10 pages) |
| AI and Philosophy, heavy week | 10 a day each |

1. Weeks run Monday to Sunday. Class minutes = all `assignment_steps` planned in that week, finished or not.
2. The week is **heavy** if class minutes plus the three normal amounts go over the whole budget. With the values above, that means more than 670 class minutes. It is also heavy if section 9 shows its "does not fit" warning.
3. Check on Monday and whenever class steps change. A week can turn heavy partway through, but it stays heavy until the next Monday so the plan does not flip back and forth.
4. In a heavy week, AI and Philosophy ask for 10 minutes a day each. Honors Club keeps its time because other people depend on it.
5. Classwork always comes first. These pages only read the assignment tables. They never move class steps, use up section 9's daily limit or plan anything after its stop time.
6. If the week is over budget even at the heavy amounts, say so plainly and suggest pausing AI and Philosophy that week.
7. Until the Assignments page has data, every week counts as normal. Shyam can also switch the current week to heavy or normal by hand.

**Done when:** tests cover a normal week, a heavy week, a week that turns heavy on Wednesday, the switch by hand, and no assignment data.

### 10a. Honors Club: lead well without carrying it all

**Goal:** succeed as Honors Club President. Pick 3 things to achieve this term, then review them for 15 minutes a week.

**Shyam's aims as president (DECIDED):** the three term goals start from these. How to measure each one is PROPOSED, and Shyam sets the target numbers.

| Aim | Possible measure |
| --- | --- |
| Reach more people | People reached through events, class visits and messages, against a target |
| Improve equity in the Honors Program | Barriers to joining or staying that were found and removed, such as unclear requirements or meeting times |
| Build software for problems the program has | Done or not done. Shyam will make this concrete later, so it starts as "Choose the first problem" |

- For equity, record barriers and actions, never personal details about students.
- Once chosen, the software project can also count as a monthly project on the AI page.

**Shyam's officers (DECIDED):** eight people to delegate to. What each one handles by default is PROPOSED and can be changed.

| Role | People | Handles by default | Backed up by |
| --- | --- | --- | --- |
| Vice President | 1 | Running events, covering for Shyam | Shyam |
| Secretary | 1 | Agendas, notes, room bookings, handover notes | Secondary secretary |
| Treasurer | 1 | Event budgets and spending | Secondary treasurer |
| PR manager | 1 | Announcements and outreach | Two PR assistants |
| Secondary secretary | 1 | Tasks from the Secretary | Secretary |
| Secondary treasurer | 1 | Tasks from the Treasurer | Treasurer |
| PR assistant | 2 | Tasks from the PR manager | PR manager |

- Shyam hands work to the four leads, and each lead shares it with their own assistants. That way Shyam follows up with four people, not eight.
- The board starts with these roles. Shyam adds names in the app, and they are not written in this file.

**Features (DECIDED):**

- **Term goals:** 3 goals with progress, such as members, events or a project that outlasts Shyam.
- **Events:** each has a date, a budget and a checklist that works backwards from the day.
- **Meetings:** agenda, notes, and action items that become tasks.
- **Delegation board:** who owns what and by when, so it is clear if too much sits with Shyam.
- **Handover notes:** what worked, saved for the next president.

**Screens (PROPOSED):**

| Tab or screen | Picture | Notes |
| --- | --- | --- |
| Overview | `honors-overview.png`, `honors-overview-laptop.png` | Next action, term goals, next event with its next open task, next meeting, weekly review, week row. A goal row opens its edit form |
| Events | `honors-events.png` | The nearest event is open: days left, budget, checklist. Other events are listed below and open the same layout at `/honors/events/[id]`. "Add spending" adds an amount to `spent` |
| Meetings | `honors-meetings.png` | The next meeting, with open items carried over from the last one, then the most recent, then earlier ones. A new action item asks who and when before it is saved |
| Board | `honors-board.png`, `honors-board-laptop.png` | Hand-over hint, count per lead, then groups in this order: Not assigned, You, Vice President, Secretary, Treasurer, PR manager. A lead's count includes their assistants. Each task shows its event or goal. Tapping one opens the task form |
| Handover | `honors-handover.png` | Notes, newest first, and one button that downloads them all |
| Weekly review | `honors-weekly-review.png` | Opened from Overview. Goal changes and finished tasks are filled in |
| Empty and special states, forms | `honors-states.png` | No goals, overdue task, nothing to do, no events, meetings, notes or tasks, and the task, event, goal, officer and week forms |

- "Officers" on the board lists all eight. The picture shows four to save space.
- In the task form, "Assistants" opens the four assistant roles.
- "Not now" on the hand-over hint keeps that task with Shyam for 7 days (`keep_until`) and does not suggest another one that day.
- Suggest handing over the task with the latest due date that is not linked to a term goal. Match it to a role by simple words: money to the Treasurer, lists, rooms and notes to the Secretary, posts and posters to the PR manager, anything else to the Vice President.

**Next action, first match wins (PROPOSED):**

Before any of these, if there are no term goals yet: "Pick 3 things to achieve this term". If nothing matches: "Nothing needs you now", with the next dated thing.

1. Shyam's own overdue task, oldest first
2. Someone else's overdue task: "Check in with (name) about (task)". If an assistant owns it, name their lead
3. A meeting in the next 3 days with no agenda, so a Monday meeting shows up on Friday
4. The weekly review, if it is Sunday or later than 7 days since the last one
5. Shyam's next task by due date
6. A term goal with no measure yet: "Decide how to measure (goal)". Shyam can snooze this

**Rules (PROPOSED):**

- One task list serves the whole page. Event checklists, meeting action items and the board are views of the same tasks, so ticking one updates all of them.
- Club tasks stay out of the Assignments page, which is classwork only.
- A term goal is a number to reach (12 of 30 members) or done / not done. No more than 3 are active.
- A new event gets this starter checklist, which Shyam can edit:

  | Days before | Task | Suggested owner |
  | --- | --- | --- |
  | 28 | Set the goal and pick who runs it | Shyam |
  | 28 | Set the budget | Treasurer |
  | 21 | Book the room and any speaker | Secretary |
  | 14 | Announce it and open sign-ups | PR manager |
  | 7 | Confirm the room, supplies and helpers | Vice President |
  | 2 | Send a reminder | PR manager |
  | 2 | Do a run-through | Vice President |
  | 0 | Run the event | Vice President |
  | 2 after | Record spending | Treasurer |
  | 2 after | Thank people and write a handover note | Secretary |

- Suggested owners are filled in by role. If nobody holds the role, the task goes to "Not assigned".
- If an event is closer than 28 days, tasks whose date has already passed are spread evenly from today to the next task's date, not all put on today.
- Events show planned budget, amount spent and what is left.
- The board groups open tasks into Shyam, the four leads with their assistants, and "Not assigned". If Shyam holds more than a third of the open tasks, and at least 3, it suggests one to hand over and the role that fits.
- The weekly review asks: what moved each goal, what is stuck, and what to hand off. It is three short answers.
- Handover notes hold what worked, what to change and useful details, linked to an event if there is one. A button exports them all as one text file.
- Other people are stored as a name and role only. No emails, phone numbers or student IDs. The page sends nothing to anyone.

**Done when:** a new event creates its dated checklist, a meeting action item appears on the board without retyping, tests cover a short-notice event and the "more than a third" hint, and the handover file opens as readable text.

### 10b. AI: learn by building

**Goal:** expand knowledge of AI. Learn one concept a week and build one small project a month.

**Features (DECIDED):**

- **Learning path:** machine learning basics, neural networks, language models, then AI apps.
- **This week:** one concept, one resource and one thing to try.
- **Explain it back:** Shyam writes the idea in their own words. If they can't, it comes back next week.
- **Project log:** what was built, what broke and what was learned. This app is project number one.

**Screens (PROPOSED):**

| Tab | Picture | Notes |
| --- | --- | --- |
| This week | `ai-this-week.png`, `ai-this-week-laptop.png` | Next action, the concept's three steps, explain box, project, week row. The explain box appears once the resource is ticked. "Write it" scrolls to it. The third step ticks itself after "Clear" or "Not yet" |
| Path | `ai-path.png` | Count, then the four stages. Each concept has one mark: Clear, This week, Comes back with a date, Skipped, or none. Opening one shows the explanation, with buttons to swap the resource, skip or move it |
| Projects | `ai-projects.png` | This month's project, then other open ones, then finished ones. The "Finish" form shows only after tapping "Finish it" |
| Special states | `ai-states.png` | Came back, after "Not yet", two waiting, heavy week, week done, opened concept, no project, path finished |

- "Write a note" replaces the project's one latest note.
- The expected finish date counts one concept a week from now, and moves by itself.

**Next action, first match wins (PROPOSED):**

1. A concept that came back: "Explain (concept) again"
2. This week's resource, if not finished
3. The thing to try
4. Explain it back
5. The month's project
6. Everything done: preview the next concept, with no pressure to start

**Rules (PROPOSED):**

- After writing, Shyam picks "Clear" or "Not yet". The app never grades it. "Not yet" brings the concept back next week beside the new one, with the earlier answer shown only after the new attempt.
- If two concepts are waiting to come back, no new one starts that week.
- An unfinished concept carries on into the next week and is not marked late.
- In a heavy week, only the resource is asked for, 10 minutes at a time, and the project is paused.
- A project should fit in about 4 hours. One is active at a time, and "what broke" and "what I learned" are needed to finish it.
- The first project, "Personal Development App", is added at the start, and stays open alongside the monthly one.
- Shyam can reorder, skip, edit and add concepts, or swap a resource.
- Resources open in a new tab. No AI service is called by this page.

**Starter path (PROPOSED).** Check that each link still works when building.

| Stage | Concept | Resource | Thing to try |
| --- | --- | --- | --- |
| 1 Basics | Learning from examples | [Linear regression](https://developers.google.com/machine-learning/crash-course/linear-regression) | Fit a line to body weight over time (sample data is fine) |
| 1 Basics | Sorting things into groups | [Classification](https://developers.google.com/machine-learning/crash-course/classification) | Sort 20 foods as high or low protein, then count the mistakes a simple rule makes |
| 1 Basics | Memorizing versus learning | [ML Crash Course](https://developers.google.com/machine-learning/crash-course), overfitting module | Hold back a fifth of some data and compare the scores |
| 2 Neural networks | What a neural network is | [But what is a neural network?](https://www.3blue1brown.com/lessons/neural-networks/) | Work through one neuron by hand |
| 2 Neural networks | How it improves | [Gradient descent](https://www.3blue1brown.com/lessons/gradient-descent/) | Take 5 downhill steps on a simple curve |
| 2 Neural networks | How errors flow back | [Backpropagation](https://www.3blue1brown.com/lessons/backpropagation/) | Draw a 2-layer network and trace one error back |
| 3 Language models | Meaning as numbers | [Embeddings](https://developers.google.com/machine-learning/crash-course/embeddings) | Guess which of 10 words sit close together, then check |
| 3 Language models | How a language model works | [Transformers](https://www.3blue1brown.com/lessons/gpt/) | Predict the next word of 5 sentences and compare with a model |
| 3 Language models | Attention | [Attention, step by step](https://www.3blue1brown.com/lessons/attention/) | Mark which words matter to "it" in 3 sentences |
| 4 AI apps | Clear instructions | [Prompt engineering](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview) | Improve one prompt three times and note what changed |
| 4 AI apps | Answering from your own notes | [Retrieval guide](https://platform.claude.com/cookbook/capabilities-retrieval-augmented-generation-guide) | Ask questions about one page of class notes |
| 4 AI apps | Agents and tools | [Building effective agents](https://www.anthropic.com/research/building-effective-agents) | Sketch which steps of a task need an agent and which do not |
| 4 AI apps | Checking quality | [Success criteria and evaluations](https://docs.anthropic.com/en/docs/test-and-evaluate/develop-tests) | Write 10 test photos' right answers for the food photo feature |

**Done when:** a concept can go from resource to explained in one sitting on a phone, "Not yet" brings it back the next week, tests cover coming back, carrying over and the two-waiting limit, and this app appears as the first project.

### 10c. Philosophy: read, question, apply

**Goal:** expand knowledge of philosophy by reading books. Read 10 pages a day, about a book a month.

**Features (DECIDED):**

- **Bookshelf:** want to read, reading and finished, with a page tracker.
- **Starter list:** Plato's *Apology*, Epictetus's *Enchiridion*, Marcus Aurelius's *Meditations*, then the *Bhagavad Gita*.
- **Idea cards:** a quote, what it means and whether Shyam agrees.
- **One-page response:** Shyam's argument for or against each finished book.
- **Live it:** one idea to practise for a week, then a note on how it went.

**Screens (PROPOSED):**

| Tab or screen | Picture | Notes |
| --- | --- | --- |
| Today | `philosophy-today.png`, `philosophy-today-laptop.png` | Next action with the page box built in, current book, this week's practice, pages in the last 7 days, week row. The page box starts at the current page plus 10 |
| Bookshelf | `philosophy-bookshelf.png` | Reading, Want to read, Finished. Covers are plain colored tiles with the title, never downloaded images. Colors go round peach, yellow, blue, lilac |
| Ideas | `philosophy-ideas.png` | Newest first, with filters. "New idea" is a form that opens from +, "Save an idea" or the log sheet. The picture shows it at the end of the page |
| One book | `philosophy-book.png` | `/philosophy/books/[id]`. Response, ideas from the book, reading dates. While a book is being read, the top block shows its progress instead |
| Special states | `philosophy-states.png` | First visit, starting a book, heavy week, last page reached, practice over, all done, no practice, no ideas, wrong page number |

- A page number below the last one logged asks "Go back to page (n)?" and changes today's log. One above the total shows the message in `philosophy-states.png`.
- In the pages chart, a day with nothing logged shows a dash, never a zero.

**Next action, first match wins (PROPOSED):**

1. No book being read: "Start (next book on the list)"
2. Today's reading not logged: "Read 10 pages, from page (n)", or "Read for 10 minutes" in a heavy week
3. A finished practice week with no note: "How did it go?"
4. A finished book with no response: "Write your one page"
5. No practice this week: "Pick one idea to live"
6. Everything done: "Done for today"

**Rules (PROPOSED):**

- Logging reading means entering the page reached. The app works out pages read. One book is being read at a time, unless Shyam adds a second.
- Page counts depend on the edition, so Shyam enters the total when starting a book. The finish date is estimated from the last 14 days of reading.
- The *Apology* and the *Enchiridion* are short, so they will take days, not a month. That is a good way to build the habit.
- Reaching the last page moves the book to finished and offers the response. The response is asked for but never blocks the next book.
- An idea card holds the quote and page, the meaning in Shyam's words, agree / disagree / unsure, and why.
- A response has three prompts: the book's main claim, Shyam's argument for or against it, and the best reply to that argument. About 300 words, with no minimum.
- A practice comes from an idea card, runs 7 days from the day it is picked, and has one tick a day plus a closing note. One runs at a time.
- Free public domain editions: [*Apology*](https://www.gutenberg.org/ebooks/1656), [*Enchiridion*](https://www.gutenberg.org/ebooks/45109), [*Meditations*](https://www.gutenberg.org/ebooks/2680). Shyam picks the edition of the *Gita*. The app links to books and does not store their text.

**Done when:** the four starter books appear in order, logging a page updates progress and the next action straight away, finishing a book offers the response, and tests cover heavy weeks, finishing a book and a full practice week.

## 11. Not in the first version

Other users, social features, a native phone app, custom-trained AI models, and AI that changes targets by itself.

## 12. How Claude Code builds this

Several subagents can build pages at the same time, but only after the shared foundation exists. Otherwise each one invents its own colors, tables and login.

The work has three parts: **setup** with Shyam awake, the **overnight run** without Shyam, and **going live** in the morning. The overnight run uses a practice copy of the database on the Mac. It never touches the real Supabase project, Vercel, or any real key, so a mistake in the night cannot harm anything real.

### 12a. Limits that always apply

- **Secrets:** no real key, password or feed link is in the project folder during the overnight run. `.env.local` holds only the practice database's local settings. Never print or commit it.
- **Real services:** do not use a connected Supabase, Vercel or other account tool, even if one is available. Do not log in to, link, push to or deploy to Supabase, Vercel, GitHub or anything else overnight.
- **Money:** do not sign up for anything, start a trial, turn on extra usage or call a paid service.
- **Deleting:** delete only files this run created, inside the project folder. Never throw away uncommitted work. Only the lead may reset the practice database, and never while page builders are running.
- **Data:** sample data only. No real health data, no photos of Shyam, and no names of real club officers in seed data or screenshots.
- **Tests:** never delete or weaken a test to make it pass.

### 12b. Order of work

1. **Foundation, the lead.** Build section 6 with sample data and every library the pages need, such as charts, calendar reading and barcode scanning. Run all checks and commit.
2. **Pages, round 1, in parallel:** Food and water, Workout, Check-in, Assignments.
3. **Join round 1.** Merge one branch at a time and run all checks after each. Then the lead builds Physique Today.
4. **Pages, round 2, in parallel:** Honors Club, AI learning, Philosophy. Join them the same way.
5. **Home, the lead.** It reads from every other page, so it comes last.
6. **Food photos, only if everything above passes.** Build the screens and both providers, tested with a fake provider. No real AI call overnight.
7. **Review.** The `reviewer` subagent compares the app with this plan. The lead fixes real gaps and leaves style opinions alone.
8. **Report** in `docs/BUILD_REPORT.md`.

If usage runs out partway, this order means the most useful pages are finished first. Commit after every step.

| Subagent | May edit |
| --- | --- |
| Food and water, without photos | `src/features/physique/food`, `src/app/physique/food` |
| Workout | `src/features/physique/workout`, `src/app/physique/workout` |
| Check-in | `src/features/physique/check-in`, `src/app/physique/check-in`, `src/lib/rules/physique` |
| Assignments | `src/features/assignments`, `src/app/assignments`, `src/lib/rules/assignments` |
| Honors Club | `src/features/honors`, `src/app/honors`, `src/lib/rules/honors` |
| AI learning | `src/features/ai-learning`, `src/app/ai`, `src/lib/rules/ai-learning` |
| Philosophy | `src/features/philosophy`, `src/app/philosophy`, `src/lib/rules/philosophy` |

Rules for every subagent:

- Read this whole file first, then build only your row.
- Edit only the folders in your row, plus your own pictures in `docs/screenshots`. Never edit shared components, migrations, `package.json` or this file. If you need such a change, work around it if you can and report it to the lead.
- Do not import code from another page's `features` folder. Share through the database, or through `src/lib/rules`.
- Work in your own git worktree, which is a separate copy of the project. Install packages from the lockfile there and run your site on a port nobody else uses.
- All worktrees share one practice database. Use your own test user and never reset it.
- Do the screenshot check in 12c for every screen.
- Run type checks, linting and your tests. Commit to your branch, but do not merge.
- Report what you built, what is missing, test results, screenshots and any shared change you need, in plain words.

### 12c. Screenshot check, for every screen

A screen is not done until it has passed this check.

1. Open the running page in a real browser with Playwright, signed in as a test user, 390 pixels wide and 844 tall, at 2x scale. Take a full-page picture if the mockup is a full page.
2. Open the screenshot **and** its picture in `docs/mockups/`, and compare them: order of blocks, spacing, sizes, corners, colors, font, text that is cut off or overlapping, and anything hidden behind the bottom bar.
3. Write down each difference, fix it and take a new screenshot. Repeat up to 3 times. Different sample numbers are fine.
4. Take and look at the other states too: no data, loading, an error, and long names with large numbers.
5. Check at 1280 pixels wide that nothing overflows or stretches oddly.
6. Save the final pictures as `docs/screenshots/<page>-<state>.png`. List any difference that is left in the report.

Where this plan and a mockup disagree, this plan wins. For example, the food mockup shows a Photo button, which stays out until step 6. A screen with no mockup follows section 5 and the closest mockup.

### 12d. Decisions while Shyam is asleep

- Do not stop to ask questions. Nobody will answer.
- **DECIDED** items are fixed. Build **PROPOSED** items as written.
- For anything **OPEN** or unclear, pick the simplest choice that is easy to change, and add it to "Choices made for you" in the report.
- Do not build anything marked "Later", or anything in section 11.
- If something is blocked or still fails after 3 real attempts, write it down, leave that part out cleanly and go on to the next piece.
- Keep `docs/BUILD_REPORT.md` up to date after each step, so a stopped run still leaves a clear record.

`docs/BUILD_REPORT.md` holds: what works, what does not, choices made for Shyam, check results with the command and its output, screenshots, how to open the app, and a plain-word explanation of each part for someone learning.

### 12e. Files to create during setup

`CLAUDE.md`, which Claude Code loads automatically and passes to subagents:

```markdown
# Personal Development App
- Read docs/PLAN.md before any work. It is the source of truth.
- Section 12a lists limits that always apply. Never push, deploy, link or log in
  to a real service unless Shyam asks for that exact step.
- During the overnight run, follow section 12d instead of asking questions.
- Never commit or print secrets. Never send physique photos to an AI service.
- Every screen must pass the screenshot check in section 12c.
- Explain finished work to Shyam in plain words, including why.
- Commands: (add the dev, test, lint, type check and screenshot commands here)
```

`.claude/agents/page-builder.md`:

```markdown
---
name: page-builder
description: Builds one page or feature from docs/PLAN.md in its own worktree
isolation: worktree
---
Read docs/PLAN.md in full. Build only the row you were given in section 12b,
following every rule there. Pass the screenshot check in 12c for each screen.
Finish by running the checks, committing to your branch and reporting back.
```

`.claude/agents/reviewer.md`:

```markdown
---
name: reviewer
description: Compares the finished app with docs/PLAN.md without changing anything
tools: Read, Grep, Glob
---
Read docs/PLAN.md, the code, docs/screenshots and docs/mockups. List only real
gaps: broken rules, missing "done when" items, security rules from section 6
that are not met, and screens that do not match their mockup. Give the file and
the reason for each. Skip style opinions.
```

`.claude/settings.json`. Worktrees start from the latest local commit, commands that reach real services are refused, and [claude.ai connectors](https://code.claude.com/docs/en/mcp) are off. Shyam's Claude account has Supabase and Vercel connected, and Claude Code would otherwise load them by itself:

```json
{
  "worktree": { "baseRef": "head" },
  "disableClaudeAiConnectors": true,
  "permissions": {
    "deny": [
      "Bash(git push *)",
      "Bash(vercel *)",
      "Bash(npx vercel *)",
      "Bash(supabase login *)",
      "Bash(supabase link *)",
      "Bash(supabase db push *)",
      "Bash(npx supabase login *)",
      "Bash(npx supabase link *)",
      "Bash(npx supabase db push *)"
    ]
  }
}
```

These rules catch the usual spelling of each command, not every possible one. The stronger protection is that no real key, login or connector is there to use. Remove the matching rule, and turn connectors back on, in the morning when it is time to go live.

`.worktreeinclude`, containing `.env.local`, so each worktree gets the practice settings. Add `.env.local` and `.claude/worktrees/` to `.gitignore`.

### 12f. What Shyam does before bed

**On the Mac, once:**

1. Install or update Claude Code (`claude update`), Git and the current long-term version of Node.js.
2. Install [OrbStack or Docker Desktop](https://supabase.com/docs/guides/local-development) and open it. The practice database runs inside it.
3. Unzip the newest `build-plan.zip` into a new, empty folder. It gives `docs/PLAN.md`, `docs/data/` and `docs/mockups/`.
4. Do not put any keys in this folder yet.
5. Check that extra paid usage is off for the Claude account.

**Start it.** Plug the Mac in and keep the lid open. In the Terminal, go to the folder and run:

```bash
caffeinate -is claude --permission-mode auto
```

`caffeinate` stops the Mac from sleeping while Claude Code is open. [Auto mode](https://code.claude.com/docs/en/permission-modes) lets Claude work without asking about each step, while a safety check blocks risky ones. Do not use the "bypass permissions" mode, which turns most of those checks off.

**Message 1, setup. Stay for this one:**

> Read docs/PLAN.md. Do setup only: create the files in 12e, start the Next.js project, start the local Supabase practice database, install Playwright and its browser, and prove it all works by taking one phone-size screenshot of a signed-in test page. Run the dev, test, lint and type check commands once. Commit. Tell me in plain words what works and whether anything would stop you overnight. Then stop.

When setup is done, close Claude Code and start it again with the same command plus `--continue`, so the new settings load. Type `/mcp` and check that Supabase and Vercel are not connected. If they are, turn them off there before going to bed.

Fix anything it reports. Read each request before approving it. This is the point of setup: the questions come while someone is awake.

**Message 2, the overnight run.** [`/goal`](https://code.claude.com/docs/en/goal) keeps Claude working until the condition is met:

> /goal Every step in section 12b of docs/PLAN.md is finished or listed as blocked with a reason in docs/BUILD_REPORT.md. Follow 12a, 12c and 12d the whole time and ask no questions. Show proof in the conversation: the output of the type check, lint, test and production build commands all passing on the main branch, a list of the final screenshots compared with their mockups, and a clean git status. Do not push, deploy or use real services. Stop after 60 turns even if it is unfinished.

**Then leave the Terminal window open.** If the Claude plan's limit is reached, Claude Code [waits and continues by itself](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset) when the limit resets, up to three times. A weekly limit can still end the night early. In that case, continue later with `claude --continue`.

One night may not finish everything. The order in 12b and the report mean nothing is lost if it stops early.

### 12g. Going live, in the morning, together

1. Read `docs/BUILD_REPORT.md`, open the app on the Mac and try each page. Give specific feedback.
2. Create a private GitHub repository and push the code.
3. Link Shyam's existing Supabase project and apply the migrations. Look at the list of changes before saying yes. Do not load sample data there, only the food and exercise lists.
4. Create a Vercel project from the repository. Shyam enters the settings from section 4 in Vercel's own settings page, never in a chat.
5. Open the site, create Shyam's account, then turn off new sign-ups in Supabase.
6. Check that a signed-out visitor sees nothing private, then open it on the phone.

Docs: [best practices](https://code.claude.com/docs/en/best-practices), [subagents](https://code.claude.com/docs/en/sub-agents), [worktrees](https://code.claude.com/docs/en/worktrees), [CLAUDE.md](https://code.claude.com/docs/en/memory), [permission rules](https://code.claude.com/docs/en/permissions).

## 13. Questions for Shyam

The page plans have no open questions. Before the overnight run, Shyam needs to confirm:

1. Everything still marked PROPOSED is built as written.
2. The night uses a practice database on the Mac, and going live happens in the morning.
3. Vercel is the host, with a private GitHub repository.
