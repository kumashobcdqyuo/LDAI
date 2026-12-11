/*
# Add personality diagnosis result to profiles

1. Modified Tables
- `profiles`: add `personality_type` (text, nullable) — e.g. "整理型", "行動型".
- `profiles`: add `personality_answers` (jsonb, nullable) — raw answers so the
  result can be recomputed later.
2. Security
- No policy changes: existing profiles policies already scope everything to the
  owner, and the new columns inherit table-level grants.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS personality_type text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS personality_answers jsonb;
