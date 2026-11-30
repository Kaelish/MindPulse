-- 0050_stress_relief_preferences.sql
-- ---------------------------------------------------------------------------
-- Personalized "Bridge to Support" ordering (panel compliance #4).
--
-- The patient may nominate the stress-relief activities they enjoy during
-- Health Background setup (HealthSetupScreen). The result screen then shows
-- those cards FIRST, in the order they picked them; the remaining cards keep
-- the long-standing default order. Nothing else in the app reads this column:
-- it never touches the stress formula, the bands, or any tip content.
--
-- Shape: text[] of stable activity ids (NOT display labels, so translation
-- can never corrupt the value):
--   'music' | 'breathe' | 'exercise' | 'journal' | 'pause'
--   example: '{music,journal}'::text[]
-- Same convention as public.doctor_profiles.tags (0001).
--
-- NOT NULL DEFAULT '{}' so every pre-existing profile immediately reads as
-- "no preferences" and falls back to the original card order — no backfill
-- needed, and a patient who skips the question keeps the default order.
--
-- Safe to re-run. RLS is untouched: profiles policies mediate whole rows, so
-- the new column is covered by the existing select/insert/update policies
-- (profiles_select_self_admin_link, profiles_insert_self_student,
-- profiles_update_self_or_admin) with no policy change and no weakening.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists stress_relief_preferences text[] not null default '{}';

comment on column public.profiles.stress_relief_preferences is
  'Ordered stress-relief activity ids the patient prefers (music, breathe, exercise, journal, pause). Display order only: Bridge to Support cards render these first, then the default order. Empty array = default order.';

-- Record what happened (same bookkeeping pattern as 0005/0018/0019).
insert into public.migration_report (legacy_table, legacy_id, legacy_email, problem)
select 'profiles', null, null,
       '0050: profiles.stress_relief_preferences added for personalized Bridge to Support order'
where not exists (
  select 1 from public.migration_report r
  where r.problem = '0050: profiles.stress_relief_preferences added for personalized Bridge to Support order'
);
