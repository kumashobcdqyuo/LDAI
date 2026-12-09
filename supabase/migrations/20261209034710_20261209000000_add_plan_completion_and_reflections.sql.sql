/*
# Plan completion tracking and reflections

1. New Tables
- `plan_reflections`: user's post-completion reflection for a study plan.
  - `id` (uuid, primary key)
  - `plan_id` (uuid, unique, references study_plans, cascade delete)
  - `user_id` (uuid, owner, defaults to auth.uid())
  - `good_points` (text, what went well)
  - `bad_points` (text, what was hard / went poorly)
  - `next_action` (text, what to try next)
  - `rating` (int, 1-5 overall satisfaction with the plan)
  - `created_at` (timestamptz)
2. Modified Tables
- `study_plans`: add `completed_at` (timestamptz, nullable). Set when the last task is
  marked done; plans with completed_at set are hidden from the UI but kept in records.
3. Security
- RLS enabled on `plan_reflections`, owner-scoped CRUD for authenticated.
- plan_reflections SELECT/UPDATE ownership via plan_id -> study_plans.user_id;
  insert with check on owner; delete owner-scoped.
*/

ALTER TABLE study_plans ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE TABLE IF NOT EXISTS plan_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL UNIQUE REFERENCES study_plans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  good_points text NOT NULL DEFAULT '',
  bad_points text NOT NULL DEFAULT '',
  next_action text NOT NULL DEFAULT '',
  rating int NOT NULL DEFAULT 3 CHECK (rating >= 1 AND rating <= 5),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE plan_reflections ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON plan_reflections TO authenticated;

DROP POLICY IF EXISTS "select_own_plan_reflections" ON plan_reflections;
CREATE POLICY "select_own_plan_reflections" ON plan_reflections
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_plan_reflections" ON plan_reflections;
CREATE POLICY "insert_own_plan_reflections" ON plan_reflections
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_plan_reflections" ON plan_reflections;
CREATE POLICY "update_own_plan_reflections" ON plan_reflections
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_plan_reflections" ON plan_reflections;
CREATE POLICY "delete_own_plan_reflections" ON plan_reflections
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
