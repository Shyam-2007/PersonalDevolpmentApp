-- Everything a new account starts with: starting targets, settings, officer roles,
-- templates, the AI path and the first books. Runs once, when the account is made.
create function private.create_starter_data() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := new.id;
  today date := (now() at time zone 'America/Los_Angeles')::date;
  lead uuid;
begin
  insert into public.profile (user_id) values (uid);
  insert into public.targets (user_id, start_date, calories, protein_g, carbs_g, fat_g, water_oz, phase, reason)
    values (uid, '2026-12-01', 2650, 180, 300, 80, 100, 'recomp', 'Starting target');
  insert into public.sleep_goals (user_id, start_date, bedtime, wake_time) values (uid, '2027-02-01', '22:30', '06:30');
  insert into public.study_settings (user_id) values (uid);
  insert into public.goal_settings (user_id) values (uid);

  insert into public.club_people (user_id, role, position) values (uid, 'vice_president', 1);
  insert into public.club_people (user_id, role, position) values (uid, 'secretary', 2) returning id into lead;
  insert into public.club_people (user_id, role, lead_id, position) values (uid, 'secondary_secretary', lead, 3);
  insert into public.club_people (user_id, role, position) values (uid, 'treasurer', 4) returning id into lead;
  insert into public.club_people (user_id, role, lead_id, position) values (uid, 'secondary_treasurer', lead, 5);
  insert into public.club_people (user_id, role, position) values (uid, 'pr_manager', 6) returning id into lead;
  insert into public.club_people (user_id, role, lead_id, position) values (uid, 'pr_assistant', lead, 7), (uid, 'pr_assistant', lead, 8);

  insert into public.templates (user_id, name, position, suggested) values (uid, 'Arms', 1, false) returning id into lead;
  insert into public.template_items (user_id, template_id, exercise_id, position, sets, reps_min, reps_max)
    select uid, lead, e.id, v.pos, v.sets, v.lo, v.hi from (values
      (1, 'Barbell_Curl', 3, 8, 12),
      (2, 'Triceps_Pushdown', 3, 10, 15),
      (3, 'Hammer_Curls', 3, 8, 12),
      (4, 'EZ-Bar_Skullcrusher', 3, 8, 12),
      (5, 'Side_Lateral_Raise', 3, 12, 20)
    ) v(pos, slug, sets, lo, hi) join public.exercises e on e.slug = v.slug;
  insert into public.templates (user_id, name, position, suggested) values (uid, 'Chest Back', 2, false) returning id into lead;
  insert into public.template_items (user_id, template_id, exercise_id, position, sets, reps_min, reps_max)
    select uid, lead, e.id, v.pos, v.sets, v.lo, v.hi from (values
      (1, 'Barbell_Incline_Bench_Press_-_Medium_Grip', 3, 8, 12),
      (2, 'Wide-Grip_Lat_Pulldown', 3, 8, 12),
      (3, 'Barbell_Bench_Press_-_Medium_Grip', 3, 5, 8),
      (4, 'Seated_Cable_Rows', 3, 8, 12),
      (5, 'Butterfly', 3, 10, 15)
    ) v(pos, slug, sets, lo, hi) join public.exercises e on e.slug = v.slug;
  insert into public.templates (user_id, name, position, suggested) values (uid, 'Legs', 3, false) returning id into lead;
  insert into public.template_items (user_id, template_id, exercise_id, position, sets, reps_min, reps_max)
    select uid, lead, e.id, v.pos, v.sets, v.lo, v.hi from (values
      (1, 'Barbell_Squat', 3, 5, 8),
      (2, 'Romanian_Deadlift', 3, 6, 10),
      (3, 'Leg_Press', 3, 8, 12),
      (4, 'Seated_Leg_Curl', 3, 10, 15),
      (5, 'Standing_Calf_Raises', 3, 10, 15)
    ) v(pos, slug, sets, lo, hi) join public.exercises e on e.slug = v.slug;
  insert into public.templates (user_id, name, position, suggested) values (uid, 'Upper A', 4, true) returning id into lead;
  insert into public.template_items (user_id, template_id, exercise_id, position, sets, reps_min, reps_max)
    select uid, lead, e.id, v.pos, v.sets, v.lo, v.hi from (values
      (1, 'Barbell_Bench_Press_-_Medium_Grip', 3, 5, 8),
      (2, 'Bent_Over_Barbell_Row', 3, 6, 10),
      (3, 'Incline_Dumbbell_Press', 3, 8, 12),
      (4, 'Wide-Grip_Lat_Pulldown', 2, 8, 12),
      (5, 'Side_Lateral_Raise', 3, 12, 20),
      (6, 'Barbell_Curl', 2, 10, 15)
    ) v(pos, slug, sets, lo, hi) join public.exercises e on e.slug = v.slug;
  insert into public.templates (user_id, name, position, suggested) values (uid, 'Lower A', 5, true) returning id into lead;
  insert into public.template_items (user_id, template_id, exercise_id, position, sets, reps_min, reps_max)
    select uid, lead, e.id, v.pos, v.sets, v.lo, v.hi from (values
      (1, 'Barbell_Squat', 3, 5, 8),
      (2, 'Romanian_Deadlift', 3, 6, 10),
      (3, 'Leg_Press', 2, 10, 15),
      (4, 'Seated_Leg_Curl', 2, 10, 15),
      (5, 'Standing_Calf_Raises', 3, 10, 15),
      (6, 'Cable_Crunch', 2, 10, 15)
    ) v(pos, slug, sets, lo, hi) join public.exercises e on e.slug = v.slug;
  insert into public.templates (user_id, name, position, suggested) values (uid, 'Upper B', 6, true) returning id into lead;
  insert into public.template_items (user_id, template_id, exercise_id, position, sets, reps_min, reps_max)
    select uid, lead, e.id, v.pos, v.sets, v.lo, v.hi from (values
      (1, 'Standing_Military_Press', 3, 6, 10),
      (2, 'Pullups', 3, 6, 10),
      (3, 'Machine_Bench_Press', 3, 8, 12),
      (4, 'Seated_Cable_Rows', 2, 10, 12),
      (5, 'Side_Lateral_Raise', 3, 12, 20),
      (6, 'Triceps_Pushdown', 3, 10, 15),
      (7, 'Barbell_Curl', 2, 10, 15)
    ) v(pos, slug, sets, lo, hi) join public.exercises e on e.slug = v.slug;
  insert into public.templates (user_id, name, position, suggested) values (uid, 'Lower B', 7, true) returning id into lead;
  insert into public.template_items (user_id, template_id, exercise_id, position, sets, reps_min, reps_max)
    select uid, lead, e.id, v.pos, v.sets, v.lo, v.hi from (values
      (1, 'Leg_Press', 3, 8, 12),
      (2, 'Barbell_Hip_Thrust', 2, 8, 12),
      (3, 'Seated_Leg_Curl', 3, 10, 15),
      (4, 'Leg_Extensions', 2, 12, 15),
      (5, 'Standing_Calf_Raises', 3, 10, 15),
      (6, 'Cable_Crunch', 2, 10, 15)
    ) v(pos, slug, sets, lo, hi) join public.exercises e on e.slug = v.slug;

  insert into public.ai_concepts (user_id, stage, position, title, resource_title, resource_url, try_this) values
    (uid, 1, 1, 'Learning from examples', 'Linear regression', 'https://developers.google.com/machine-learning/crash-course/linear-regression', 'Fit a line to body weight over time (sample data is fine)'),
    (uid, 1, 2, 'Sorting things into groups', 'Classification', 'https://developers.google.com/machine-learning/crash-course/classification', 'Sort 20 foods as high or low protein, then count the mistakes a simple rule makes'),
    (uid, 1, 3, 'Memorizing versus learning', 'ML Crash Course, overfitting module', 'https://developers.google.com/machine-learning/crash-course', 'Hold back a fifth of some data and compare the scores'),
    (uid, 2, 4, 'What a neural network is', 'But what is a neural network?', 'https://www.3blue1brown.com/lessons/neural-networks/', 'Work through one neuron by hand'),
    (uid, 2, 5, 'How it improves', 'Gradient descent', 'https://www.3blue1brown.com/lessons/gradient-descent/', 'Take 5 downhill steps on a simple curve'),
    (uid, 2, 6, 'How errors flow back', 'Backpropagation', 'https://www.3blue1brown.com/lessons/backpropagation/', 'Draw a 2-layer network and trace one error back'),
    (uid, 3, 7, 'Meaning as numbers', 'Embeddings', 'https://developers.google.com/machine-learning/crash-course/embeddings', 'Guess which of 10 words sit close together, then check'),
    (uid, 3, 8, 'How a language model works', 'Transformers', 'https://www.3blue1brown.com/lessons/gpt/', 'Predict the next word of 5 sentences and compare with a model'),
    (uid, 3, 9, 'Attention', 'Attention, step by step', 'https://www.3blue1brown.com/lessons/attention/', 'Mark which words matter to "it" in 3 sentences'),
    (uid, 4, 10, 'Clear instructions', 'Prompt engineering', 'https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview', 'Improve one prompt three times and note what changed'),
    (uid, 4, 11, 'Answering from your own notes', 'Retrieval guide', 'https://platform.claude.com/cookbook/capabilities-retrieval-augmented-generation-guide', 'Ask questions about one page of class notes'),
    (uid, 4, 12, 'Agents and tools', 'Building effective agents', 'https://www.anthropic.com/research/building-effective-agents', 'Sketch which steps of a task need an agent and which do not'),
    (uid, 4, 13, 'Checking quality', 'Success criteria and evaluations', 'https://docs.anthropic.com/en/docs/test-and-evaluate/develop-tests', 'Write 10 test photos'' right answers for the food photo feature');
  insert into public.ai_projects (user_id, title, goal, monthly, started_on)
    values (uid, 'Personal Development App', 'A private app that tracks daily life and four long-term goals.', false, today);
  insert into public.books (user_id, title, author, position, url) values
    (uid, 'Apology', 'Plato', 1, 'https://www.gutenberg.org/ebooks/1656'),
    (uid, 'Enchiridion', 'Epictetus', 2, 'https://www.gutenberg.org/ebooks/45109'),
    (uid, 'Meditations', 'Marcus Aurelius', 3, 'https://www.gutenberg.org/ebooks/2680'),
    (uid, 'Bhagavad Gita', '', 4, null);
  return new;
end $$;
revoke all on function private.create_starter_data() from public, anon, authenticated;
create trigger create_starter_data after insert on auth.users
  for each row execute function private.create_starter_data();
