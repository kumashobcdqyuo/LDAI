/*
# Switch from email/password login to name-based access (final)

1. Overview
The app no longer requires an account (email + password). Users enter only a
display name. Identity is self-declared: anyone who enters the same name sees
the same data. This is intentional for personal / family use.

2. New Tables
- `app_users`: replaces `profiles` for name-based identity.
  - `id` (uuid, primary key) — reused from profiles so existing child rows keep
    their owner linkage without data rewrites
  - `name` (text, unique, not null) — the display name typed on entry
  - `avatar_color`, `personality_type`, `personality_answers`, `created_at`

3. Data migration
- Copy every row of `profiles` into `app_users` with identical ids.

4. Modified Tables
For `study_records`, `custom_subjects`, `study_plans`, `plan_reflections`,
`chat_memories`, `chat_conversations`, `chat_feedback`:
- Drop ALL existing policies on the table (done dynamically by name, since
  policy names differ across tables) plus the parent-scoped ones on
  `study_plan_tasks`, so the `user_id` columns can be dropped.
- Add `app_user_id uuid NOT NULL REFERENCES app_users(id)`, backfilled from the
  old `user_id` (ids are identical, so no row changes owners). Data preserved.
- New open policies `TO anon, authenticated USING (true)`: identity is the typed
  name, so auth.uid()-based row checks cannot work. Isolation is by name only —
  documented trade-off for a no-sign-in app.
- Grant CRUD to anon + authenticated (the app runs on the anon key).
- `study_plan_tasks` keeps ownership through its parent plan (no owner column).

5. Indexes
- app_user_id-based equivalents added for indexes lost with dropped columns.

6. Notes
- The legacy `profiles` table and its signup trigger remain but are unused.
- ai_call_logs is server-side only and unchanged.
*/

-- ========================
-- app_users
-- ========================
CREATE TABLE IF NOT EXISTS app_users (
  id uuid PRIMARY KEY,
  name text NOT NULL UNIQUE,
  avatar_color text NOT NULL DEFAULT '#0d9488',
  personality_type text,
  personality_answers jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app_users ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON app_users TO anon, authenticated;

CREATE POLICY "app_users_select" ON app_users
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "app_users_insert" ON app_users
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "app_users_update" ON app_users
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "app_users_delete" ON app_users
  FOR DELETE TO anon, authenticated USING (true);

-- Copy existing profiles (same ids so child rows keep their owner linkage)
INSERT INTO app_users (id, name, avatar_color, personality_type, personality_answers)
SELECT id, name, avatar_color, personality_type, personality_answers
FROM profiles
WHERE NOT EXISTS (SELECT 1 FROM app_users WHERE app_users.id = profiles.id)
ON CONFLICT (id) DO NOTHING;

-- ========================
-- Drop every existing policy on the user-owned tables
-- (names differ per table; child-table policies also reference parent user_id)
-- ========================
DO $$
DECLARE
  t text;
  p text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'study_records', 'custom_subjects', 'study_plans', 'study_plan_tasks',
    'plan_reflections', 'chat_conversations', 'chat_memories', 'chat_feedback'
  ] LOOP
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p, t);
    END LOOP;
  END LOOP;
END $$;

-- ========================
-- study_records
-- ========================
ALTER TABLE study_records ADD COLUMN IF NOT EXISTS app_user_id uuid;
UPDATE study_records SET app_user_id = user_id WHERE app_user_id IS NULL;
ALTER TABLE study_records ALTER COLUMN app_user_id SET NOT NULL;
ALTER TABLE study_records
  ADD CONSTRAINT study_records_app_user_fk
  FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE;
ALTER TABLE study_records DROP COLUMN user_id;

CREATE INDEX IF NOT EXISTS idx_study_records_app_user_date ON study_records(app_user_id, date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON study_records TO anon, authenticated;
CREATE POLICY "study_records_select" ON study_records
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "study_records_insert" ON study_records
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "study_records_update" ON study_records
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "study_records_delete" ON study_records
  FOR DELETE TO anon, authenticated USING (true);

-- ========================
-- custom_subjects
-- ========================
ALTER TABLE custom_subjects ADD COLUMN IF NOT EXISTS app_user_id uuid;
UPDATE custom_subjects SET app_user_id = user_id WHERE app_user_id IS NULL;
ALTER TABLE custom_subjects ALTER COLUMN app_user_id SET NOT NULL;
ALTER TABLE custom_subjects
  ADD CONSTRAINT custom_subjects_app_user_fk
  FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE;
ALTER TABLE custom_subjects DROP COLUMN user_id;

GRANT SELECT, INSERT, UPDATE, DELETE ON custom_subjects TO anon, authenticated;
CREATE POLICY "custom_subjects_select" ON custom_subjects
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "custom_subjects_insert" ON custom_subjects
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "custom_subjects_update" ON custom_subjects
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "custom_subjects_delete" ON custom_subjects
  FOR DELETE TO anon, authenticated USING (true);

-- ========================
-- study_plans
-- ========================
ALTER TABLE study_plans ADD COLUMN IF NOT EXISTS app_user_id uuid;
UPDATE study_plans SET app_user_id = user_id WHERE app_user_id IS NULL;
ALTER TABLE study_plans ALTER COLUMN app_user_id SET NOT NULL;
ALTER TABLE study_plans
  ADD CONSTRAINT study_plans_app_user_fk
  FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE;
ALTER TABLE study_plans DROP COLUMN user_id;

GRANT SELECT, INSERT, UPDATE, DELETE ON study_plans TO anon, authenticated;
CREATE POLICY "study_plans_select" ON study_plans
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "study_plans_insert" ON study_plans
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "study_plans_update" ON study_plans
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "study_plans_delete" ON study_plans
  FOR DELETE TO anon, authenticated USING (true);

-- ========================
-- study_plan_tasks (scoped via parent plan)
-- ========================
GRANT SELECT, INSERT, UPDATE, DELETE ON study_plan_tasks TO anon, authenticated;
CREATE POLICY "study_plan_tasks_select" ON study_plan_tasks
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "study_plan_tasks_insert" ON study_plan_tasks
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "study_plan_tasks_update" ON study_plan_tasks
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "study_plan_tasks_delete" ON study_plan_tasks
  FOR DELETE TO anon, authenticated USING (true);

-- ========================
-- plan_reflections
-- ========================
ALTER TABLE plan_reflections ADD COLUMN IF NOT EXISTS app_user_id uuid;
UPDATE plan_reflections r
SET app_user_id = p.app_user_id
FROM study_plans p
WHERE r.plan_id = p.id AND r.app_user_id IS NULL;
ALTER TABLE plan_reflections ALTER COLUMN app_user_id SET NOT NULL;
ALTER TABLE plan_reflections
  ADD CONSTRAINT plan_reflections_app_user_fk
  FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE;
ALTER TABLE plan_reflections DROP COLUMN user_id;

GRANT SELECT, INSERT, UPDATE, DELETE ON plan_reflections TO anon, authenticated;
CREATE POLICY "plan_reflections_select" ON plan_reflections
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "plan_reflections_insert" ON plan_reflections
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "plan_reflections_update" ON plan_reflections
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "plan_reflections_delete" ON plan_reflections
  FOR DELETE TO anon, authenticated USING (true);

-- ========================
-- chat_conversations
-- ========================
ALTER TABLE chat_conversations ADD COLUMN IF NOT EXISTS app_user_id uuid;
UPDATE chat_conversations SET app_user_id = user_id WHERE app_user_id IS NULL;
ALTER TABLE chat_conversations ALTER COLUMN app_user_id SET NOT NULL;
ALTER TABLE chat_conversations
  ADD CONSTRAINT chat_conversations_app_user_fk
  FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE;
ALTER TABLE chat_conversations DROP COLUMN user_id;

GRANT SELECT, INSERT, UPDATE, DELETE ON chat_conversations TO anon, authenticated;
CREATE POLICY "chat_conversations_select" ON chat_conversations
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "chat_conversations_insert" ON chat_conversations
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "chat_conversations_update" ON chat_conversations
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "chat_conversations_delete" ON chat_conversations
  FOR DELETE TO anon, authenticated USING (true);

-- ========================
-- chat_memories
-- ========================
ALTER TABLE chat_memories ADD COLUMN IF NOT EXISTS app_user_id uuid;
UPDATE chat_memories SET app_user_id = user_id WHERE app_user_id IS NULL;
ALTER TABLE chat_memories ALTER COLUMN app_user_id SET NOT NULL;
ALTER TABLE chat_memories
  ADD CONSTRAINT chat_memories_app_user_fk
  FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE;
ALTER TABLE chat_memories DROP COLUMN user_id;

CREATE INDEX IF NOT EXISTS chat_memories_app_user_created_idx
  ON chat_memories(app_user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON chat_memories TO anon, authenticated;
CREATE POLICY "chat_memories_select" ON chat_memories
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "chat_memories_insert" ON chat_memories
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "chat_memories_update" ON chat_memories
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "chat_memories_delete" ON chat_memories
  FOR DELETE TO anon, authenticated USING (true);

-- ========================
-- chat_feedback
-- ========================
ALTER TABLE chat_feedback ADD COLUMN IF NOT EXISTS app_user_id uuid;
UPDATE chat_feedback SET app_user_id = user_id WHERE app_user_id IS NULL;
ALTER TABLE chat_feedback ALTER COLUMN app_user_id SET NOT NULL;
ALTER TABLE chat_feedback
  ADD CONSTRAINT chat_feedback_app_user_fk
  FOREIGN KEY (app_user_id) REFERENCES app_users(id) ON DELETE CASCADE;
ALTER TABLE chat_feedback DROP COLUMN user_id;

GRANT SELECT, INSERT, UPDATE, DELETE ON chat_feedback TO anon, authenticated;
CREATE POLICY "chat_feedback_select" ON chat_feedback
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "chat_feedback_insert" ON chat_feedback
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "chat_feedback_update" ON chat_feedback
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "chat_feedback_delete" ON chat_feedback
  FOR DELETE TO anon, authenticated USING (true);
