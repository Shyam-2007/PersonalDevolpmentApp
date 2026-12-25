-- Every table in section 7 of docs/PLAN.md.
-- Personal tables start with the same columns, and a child row can only point at
-- a parent that belongs to the same user, because the link includes user_id.

create schema if not exists private;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create type public.meal as enum ('breakfast', 'lunch', 'snack', 'dinner');
create type public.food_entry_method as enum ('search', 'barcode', 'saved_meal', 'photo');
create type public.week_mode as enum ('normal', 'heavy');
create type public.club_role as enum (
  'vice_president', 'secretary', 'treasurer', 'pr_manager',
  'secondary_secretary', 'secondary_treasurer', 'pr_assistant');
create type public.club_owner_kind as enum ('me', 'person', 'unassigned');
create type public.concept_status as enum ('waiting', 'active', 'review', 'clear', 'skipped');
create type public.explanation_result as enum ('clear', 'not_yet');
create type public.project_status as enum ('active', 'finished');
create type public.book_status as enum ('want', 'reading', 'finished');
create type public.stance as enum ('agree', 'disagree', 'unsure');
create type public.check_in_decision as enum ('accepted', 'rejected');
create type public.photo_angle as enum ('front', 'side', 'back');

-- Shared -------------------------------------------------------------------
create table public.profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  timezone text not null default 'America/Los_Angeles',
  height_in numeric check (height_in > 0),
  birth_year int check (birth_year between 1900 and 2100)
);

-- Physique -----------------------------------------------------------------
create table public.targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  start_date date not null,
  calories int not null check (calories > 0),
  protein_g int not null check (protein_g >= 0),
  carbs_g int not null check (carbs_g >= 0),
  fat_g int not null check (fat_g >= 0),
  water_oz int not null check (water_oz >= 0),
  phase text not null default 'recomp',
  reason text not null default ''
);
comment on table public.targets is
  'A history. The target for a day is the row with the latest start_date on or before it, newest created_at first.';

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  owner_id uuid references auth.users on delete cascade,
  name text not null check (name <> ''),
  unit text not null,
  unit_grams numeric not null check (unit_grams > 0),
  kcal numeric not null check (kcal >= 0),
  protein numeric not null check (protein >= 0),
  carbs numeric not null check (carbs >= 0),
  fat numeric not null check (fat >= 0),
  source text not null default 'own',
  barcode text
);
comment on table public.foods is 'Nutrition per 100 g. owner_id is empty for the shared list.';

create table public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  name text not null check (name <> ''),
  unique (id, user_id)
);
create table public.saved_meal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  saved_meal_id uuid not null,
  food_id uuid not null references public.foods on delete cascade,
  grams numeric not null check (grams > 0),
  foreign key (saved_meal_id, user_id) references public.saved_meals (id, user_id) on delete cascade
);
create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  date date not null,
  meal public.meal not null,
  food_id uuid references public.foods on delete set null,
  food_name text not null,
  grams numeric not null check (grams > 0),
  kcal numeric not null check (kcal >= 0),
  protein numeric not null check (protein >= 0),
  carbs numeric not null check (carbs >= 0),
  fat numeric not null check (fat >= 0),
  entry_method public.food_entry_method not null default 'search'
);
comment on table public.food_logs is 'kcal, protein, carbs and fat are totals for the portion, copied when logged.';

create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  date date not null,
  ounces numeric not null check (ounces > 0)
);
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  primary_muscles text[] not null default '{}',
  secondary_muscles text[] not null default '{}',
  equipment text not null default 'other'
);
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  name text not null check (name <> ''),
  position int not null default 0,
  suggested boolean not null default false,
  unique (id, user_id)
);
comment on column public.templates.suggested is 'True for the four extra templates the plan offers, false for Shyam''s own.';
create table public.template_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  template_id uuid not null,
  exercise_id uuid not null references public.exercises on delete cascade,
  position int not null,
  sets int not null default 3 check (sets between 1 and 20),
  reps_min int not null default 8 check (reps_min > 0),
  reps_max int not null default 12,
  rest_seconds int not null default 120 check (rest_seconds >= 0),
  check (reps_max >= reps_min),
  foreign key (template_id, user_id) references public.templates (id, user_id) on delete cascade
);
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  date date not null,
  template_id uuid,
  name text not null default 'Workout',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  notes text not null default '',
  unique (id, user_id),
  foreign key (template_id, user_id) references public.templates (id, user_id) on delete set null (template_id)
);
create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  workout_id uuid not null,
  exercise_id uuid not null references public.exercises,
  exercise_position int not null default 0,
  set_number int not null check (set_number > 0),
  weight numeric check (weight >= 0),
  reps int check (reps >= 0),
  done boolean not null default false,
  reps_min int, reps_max int, rest_seconds int,
  unique (workout_id, exercise_position, set_number),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);
comment on column public.workout_sets.reps_min is 'The aim, copied from the template when the workout starts.';
create table public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  date date not null,
  weight numeric not null check (weight between 50 and 700),
  unique (user_id, date)
);
create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  period_start date not null, period_end date not null check (period_end >= period_start),
  waist_in numeric check (waist_in > 0),
  energy int check (energy between 1 and 5),
  hunger int check (hunger between 1 and 5),
  sleep int check (sleep between 1 and 5),
  pain boolean not null default false,
  notes text not null default '',
  suggestion jsonb,
  reason text not null default '',
  decision public.check_in_decision,
  decided_at timestamptz,
  unique (id, user_id), unique (user_id, period_end)
);
create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check_in_id uuid not null,
  angle public.photo_angle not null,
  storage_path text not null,
  unique (check_in_id, angle),
  foreign key (check_in_id, user_id) references public.check_ins (id, user_id) on delete cascade
);

-- Home ---------------------------------------------------------------------
create table public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  wake_date date not null,
  asleep_at timestamptz not null, awake_at timestamptz not null,
  check (awake_at > asleep_at and awake_at < asleep_at + interval '24 hours'),
  unique (user_id, wake_date)
);
create table public.sleep_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  start_date date not null, bedtime time not null, wake_time time not null,
  unique (user_id, start_date)
);

-- Assignments --------------------------------------------------------------
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  feed_uid text,
  title text not null check (title <> ''),
  course text not null default '',
  due_date date not null,
  url text,
  description text not null default '',
  done_at timestamptz, last_seen_at timestamptz, ask_again_on date,
  unique (id, user_id), unique (user_id, feed_uid)
);
create table public.assignment_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  assignment_id uuid not null,
  position int not null,
  title text not null check (title <> ''),
  minutes int not null check (minutes between 1 and 1440),
  planned_date date,
  moved_by_hand boolean not null default false,
  done_at timestamptz,
  done_with_assignment boolean not null default false,
  foreign key (assignment_id, user_id) references public.assignments (id, user_id) on delete cascade
);
comment on column public.assignment_steps.done_with_assignment is
  'True when marking the whole assignment finished ticked this step, so undoing brings back only those.';
create table public.study_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  daily_cap_minutes int not null default 150 check (daily_cap_minutes between 1 and 1440),
  stop_time time not null default '22:00',
  last_synced_at timestamptz,
  last_sync_failed_at timestamptz,
  last_spread_on date
);

-- Honors Club, AI, Philosophy ----------------------------------------------
create table public.goal_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  weekly_budget_minutes int not null default 1050 check (weekly_budget_minutes >= 0),
  club_minutes int not null default 90 check (club_minutes >= 0),
  ai_minutes int not null default 150 check (ai_minutes >= 0),
  philosophy_minutes int not null default 140 check (philosophy_minutes >= 0),
  heavy_daily_minutes int not null default 10 check (heavy_daily_minutes >= 0),
  pages_per_day int not null default 10 check (pages_per_day > 0)
);
create table public.week_modes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  week_start date not null check (extract(isodow from week_start) = 1),
  mode public.week_mode not null,
  set_by_hand boolean not null default false,
  unique (user_id, week_start)
);
create table public.club_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  term text not null default '',
  title text not null check (title <> ''),
  measured boolean not null default false,
  target_number numeric, current_number numeric not null default 0,
  unit text not null default '',
  done_at timestamptz,
  position int not null default 0,
  snoozed_until date,
  unique (id, user_id)
);
comment on column public.club_goals.measured is
  'False until Shyam has decided how to measure it. When true, an empty target_number means done or not done.';
create table public.club_people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  name text not null default '',
  role public.club_role not null,
  lead_id uuid,
  active boolean not null default true,
  position int not null default 0,
  unique (id, user_id),
  foreign key (lead_id, user_id) references public.club_people (id, user_id) on delete set null (lead_id)
);
create table public.club_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  title text not null check (title <> ''),
  date date not null,
  budget numeric check (budget >= 0), spent numeric not null default 0 check (spent >= 0),
  notes text not null default '',
  unique (id, user_id)
);
create table public.club_meetings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  date date not null, agenda text not null default '', notes text not null default '',
  unique (id, user_id)
);
create table public.club_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  title text not null check (title <> ''),
  owner_kind public.club_owner_kind not null default 'unassigned',
  person_id uuid,
  due_date date,
  event_id uuid, meeting_id uuid, goal_id uuid,
  done_at timestamptz, keep_until date,
  position int not null default 0,
  check (owner_kind = 'person' or person_id is null),
  foreign key (person_id, user_id) references public.club_people (id, user_id) on delete set null (person_id),
  foreign key (event_id, user_id) references public.club_events (id, user_id) on delete cascade,
  foreign key (meeting_id, user_id) references public.club_meetings (id, user_id) on delete set null (meeting_id),
  foreign key (goal_id, user_id) references public.club_goals (id, user_id) on delete set null (goal_id)
);
create table public.club_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  week_start date not null, reviewed_on date not null,
  moved text not null default '', stuck text not null default '', hand_off text not null default '',
  unique (user_id, week_start)
);
create table public.club_handover_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  event_id uuid,
  title text not null check (title <> ''),
  worked text not null default '', change text not null default '', details text not null default '',
  foreign key (event_id, user_id) references public.club_events (id, user_id) on delete set null (event_id)
);
create table public.ai_concepts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  stage int not null check (stage between 1 and 4),
  position int not null,
  title text not null check (title <> ''),
  resource_title text not null default '', resource_url text not null default '',
  try_this text not null default '',
  status public.concept_status not null default 'waiting',
  started_on date, resource_done_at timestamptz, tried_at timestamptz,
  review_on date,
  unique (id, user_id)
);
comment on column public.ai_concepts.review_on is 'With status review: the Monday it comes back.';
create table public.ai_explanations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  concept_id uuid not null,
  date date not null, text text not null default '',
  result public.explanation_result,
  foreign key (concept_id, user_id) references public.ai_concepts (id, user_id) on delete cascade
);
create table public.ai_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  title text not null check (title <> ''), goal text not null default '',
  status public.project_status not null default 'active',
  monthly boolean not null default true,
  started_on date not null default (now() at time zone 'America/Los_Angeles')::date,
  finished_on date,
  latest_note text not null default '', built text not null default '',
  broke text not null default '', learned text not null default '', url text
);
create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  title text not null check (title <> ''), author text not null default '',
  position int not null default 0,
  status public.book_status not null default 'want',
  total_pages int check (total_pages > 0),
  started_on date, finished_on date, url text,
  unique (id, user_id)
);
create table public.reading_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  book_id uuid not null,
  date date not null,
  from_page int not null check (from_page >= 0),
  to_page int not null check (to_page >= from_page),
  minutes int check (minutes >= 0),
  unique (book_id, date),
  foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade
);
comment on table public.reading_logs is
  'from_page is the page Shyam was on before, to_page the page reached. Pages read = to_page - from_page.';
create table public.idea_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  book_id uuid,
  quote text not null default '', page int check (page > 0),
  meaning text not null default '',
  stance public.stance not null default 'unsure', why text not null default '',
  unique (id, user_id),
  foreign key (book_id, user_id) references public.books (id, user_id) on delete set null (book_id)
);
create table public.book_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  book_id uuid not null unique,
  claim text not null default '', argument text not null default '', best_reply text not null default '',
  finished_at timestamptz,
  foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade
);
comment on column public.book_responses.finished_at is 'Empty while it is a draft.';
create table public.practices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  idea_card_id uuid not null,
  start_date date not null,
  days_done date[] not null default '{}',
  reflection text not null default '',
  closed_at timestamptz,
  foreign key (idea_card_id, user_id) references public.idea_cards (id, user_id) on delete cascade
);

-- Row level security, permissions, updated_at and an index for every table ---
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'user_id'
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
    execute format('create index on public.%I (user_id)', t);
    execute format('create trigger touch before update on public.%I
      for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- A log or saved meal may only point at a food its owner can see.
create policy "food is visible" on public.food_logs as restrictive for all to authenticated
  using (true) with check (food_id is null or exists (select 1 from public.foods f where f.id = food_id));
create policy "food is visible" on public.saved_meal_items as restrictive for all to authenticated
  using (true) with check (exists (select 1 from public.foods f where f.id = food_id));

alter table public.foods enable row level security;
create policy "read shared and own" on public.foods for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "add own" on public.foods for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "change own" on public.foods for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "delete own" on public.foods for delete to authenticated using (owner_id = (select auth.uid()));
revoke all on public.foods from anon;
grant select, insert, update, delete on public.foods to authenticated, service_role;
create trigger touch before update on public.foods for each row execute function private.touch_updated_at();

alter table public.exercises enable row level security;
create policy "read" on public.exercises for select to authenticated using (true);
revoke all on public.exercises from anon, authenticated;
grant select on public.exercises to authenticated;
grant select, insert, update, delete on public.exercises to service_role;

create index on public.food_logs (user_id, date);
create index on public.water_logs (user_id, date);
create index on public.workouts (user_id, date);
create index on public.workout_sets (exercise_id);
create index on public.targets (user_id, start_date);
create index on public.assignment_steps (assignment_id);
create index on public.assignments (user_id, due_date);

-- Private photo storage. Files are stored under "<user id>/...".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 15728640, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "own progress photos" on storage.objects for all to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
