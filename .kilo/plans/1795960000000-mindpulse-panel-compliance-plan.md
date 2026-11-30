# MindPulse Capstone Panel Compliance — Implementation Plan

**Status:** Planning only. No source files modified.  
**Deadline:** 3–4 days.  
**Scope:** mindpulse-mobile (Expo/React Native patient app), mindpulse-web (React doctor/admin portal), supabase/migrations (PostgreSQL schema + RLS). The Django backend (`mindpulse-backend`) is thin (video calls + emotion inference only) and is NOT involved in these compliances.

---

## 1. Existing implementation summary (per compliance)

### C1 — Prioritize patients with High stress results
Patient lists that exist in doctor/admin interfaces:

| List | View (file) | Data source (service fn) | Currently sorted by | Shows stress? |
|---|---|---|---|---|
| Doctor patient cases | `mindpulse-web/src/views/doctor/StudentCasesView.tsx` | `fetchStudentCases()` in `services/studentCases.ts` | `profiles.created_at asc` (DB), then client filter by status | Yes (`status`, `score`) |
| Doctor dashboard "Recent Cases" | `mindpulse-web/src/views/doctor/DoctorDashboardView.tsx` | `fetchDoctorDashboardOverview()` in `services/doctorDashboard.ts` | **Already sorted by stress desc** (`b.stress - a.stress`), `slice(0,5)` | Yes (`risk`, `stress`) |
| Admin patient accounts | `mindpulse-web/src/views/admin/AdminUsersView.tsx` | `fetchAdminAccounts()` in `services/admin.ts` | `profiles.created_at desc` (DB) | Yes (`latestLevel`, `latestScore`) |
| Admin assessment records | `mindpulse-web/src/views/admin/AdminRecordsView.tsx` (tabs: assessments/students/at-risk/consultations) | `fetchAdminResults()`, `fetchRecordBundles()`, `fetchConsultationRecords()` in `services/admin.ts` + `services/adminRecords.ts` | `at-risk` sorted by score desc; others unsorted / created_at desc | Yes |
| Admin detection results | `mindpulse-web/src/views/admin/AdminResultsView.tsx` | `fetchAdminResults()` | DB newest-first; client filters only | Yes (filter, no sort) |
| Admin assessment outcomes table | `mindpulse-web/src/views/admin/AdminAssessmentView.tsx` | `fetchAssessmentOutcomes()` in `services/assessmentOutcomes.ts` | newest-first, windowed to 12 | Yes (level pill) |

Stress classification source: `stress_sessions.stress_level` (`Low` \| `Moderate` \| `High`, DB check constraint) and `stress_sessions.score` (0–100). Band thresholds: High > 60, Moderate > 35, Low ≤ 35 (`levelForScore` / `bandForScore`, duplicated in web `services/admin.ts:10` and mobile `services/dashboard.ts:58`).

"Latest" assessment semantics: only `assessment_type = 'daily'` sessions drive current status; `supplementary` sessions feed averages only. Latest daily session per user is picked client-side (`latestSessionsByUser`, `buildStudentCase`, `buildRecord`).

**No booking workflow changes needed.** Sorting is purely presentational on top of existing read queries.

### C2 — Research stress factors for Cebu City residents (collect/store/display)
No stress-factor/reason field exists anywhere. Confirmed by grep: only survey item q105 ("How many sources of stress...") in `mindpulse-mobile/src/i18n/en.ts:44` and copy in result screens.

Reusable assets:
- `stress_sessions.survey_answers` (jsonb) — already stores `{toolId, toolTitle, items:[{id,text,reverse,value,label}]}` per session (migration 0019). Used by `ToolSurveyScreen` and PSS-10 snapshot (`StressSurveyScreen:144`).
- `profiles` jsonb arrays: `mental_conditions`, `physical_conditions`, `lifestyle_habits` (health/onboarding, `HealthSetupScreen`).
- Assessment tool registry: `services/assessmentTools.ts` + admin tool builder (`AdminAssessmentView`), migration 0005.
- Stress survey already has Part 1 (PSS-10) + Part 2 (lifestyle/physiological indicators) in `StressSurveyScreen.tsx` with interstitial grid (sleep, breathing, mood, stressors, symptoms, device, energy).

No existing "reason for stress" question or column. Minimum change = add a multi-select stress-factor question to the assessment flow and persist selected factors per session.

### C4 — Personalize Bridge to Support cards
The five cards are the self-guided tool launcher in `mindpulse-mobile/src/screens/assessment/AssessmentResultScreen.tsx`:
- `LAUNCHER_ORDER = ['breathe', 'music', 'exercise', 'journal', 'pause']` (line 40), fixed order, never reshuffles.
- `TOOL_UI` (line 44) defines icon/bg/fg per tool.
- Rendered in the `toolsCard` section; only tools whose `action` appears in `actionableTipsFor(band)` show (`launcherActions`, line 208).

Registration: `mindpulse-mobile/src/screens/auth/AuthScreen.tsx` — collects first/last name, MI, email, phone, birth_date, sex (gender), password, consent; writes via `supabase.auth.signUp(..., data: {...})` + server trigger `handle_new_user()` + client profiles upsert.

Profile/onboarding: `mindpulse-mobile/src/screens/onboarding/HealthSetupScreen.tsx` — year_level, program, living_situation, mental_conditions, physical_conditions, lifestyle_habits, none_apply, onboarding_complete; upserted to `public.profiles`.

Profile viewing/editing: `mindpulse-mobile/src/screens/patient/PatientProfileScreen.tsx` + `./settings/AccountInfoModal.tsx` (name/email only).

No existing preference/interest field. Smallest change = add a `stress_relief_preferences` jsonb (text[]) column to `profiles`, collect via registration or HealthSetup or a profile setting, read in `AssessmentResultScreen`, reorder `LAUNCHER_ORDER` dynamically, keep all 5 cards accessible.

### C5 — Include reason for stress in assessment report
No stress-reason data collected anywhere (grep confirmed). The "report" surfaces are:
- `AssessmentResultScreen.tsx` (mobile result screen — fusion card, advisory card, tools card, resources).
- Web `AdminResultsView.tsx` / `AdminAssessmentView.tsx` (doctor/admin detection results).

The assessment flow where a reason question fits best: `StressSurveyScreen.tsx` (Part 2 / interstitial already covers "stressors" as a topic label but captures no selection) or as a dedicated question before/after the survey.

Storage options (per assessment, not permanent profile):
- `stress_sessions.survey_answers` jsonb — already holds per-session item answers; can add stress-factor items.
- New `stress_sessions` column (e.g. `stress_factors` text[]) — cleanest, explicit, per-session.

Minimum change: collect selected factors during assessment, store per session, display in `AssessmentResultScreen` (and optionally web results detail).

### C6 — Explain/justify weighted fusion (50/20/20/10)
Weights are **hardcoded constants**, not configurable:

- Mobile source of truth: `mindpulse-mobile/src/services/stressFormula.ts` — `fuseStressScore()` (line 71): survey 0.5, heartRate 0.2, face 0.2, reaction 0.1; null components skipped and weights **renormalized** over present indicators (`totalWeight` divisor, line 86-87).
- Web mirror: `mindpulse-web/src/services/assessmentOutcomes.ts` — `surveyComponentOf` (×0.5 → max 50), `heartRateComponentOf` (×0.2 → max 20), `facialComponentOf` (×0.2 → max 20), `reactionComponentOf` (×0.1 → max 10). Same transforms; comments say "keep in sync with stressFormula.ts".
- Indicator normalization (0–100 stress): survey = PSS-10 0–100; HR = \|bpm−70\|×2 clamped; face = happy 20 / neutral 50 / sad 80 pulled toward neutral by confidence; reaction = (ms−250)/3 clamped.
- Missing modality: component omitted; remaining weights renormalize (so sum still = 100%). E.g. standalone flow (`FinalStressScoreScreen.tsx`) uses only HR + reaction → 0.2/0.1 renormalized to 67%/33% (lines 105-106, 120).
- Classification thresholds: score > 60 High, > 35 Moderate, ≤ 35 Low (`getLevel` line 37, `riskForScore` line 110, `levelForScore` line 58).
- Displayed badges are hardcoded literals in `AssessmentResultScreen.tsx` (50%/20%/20%/10%, lines 502/518/531/544) and `FinalStressScoreScreen.tsx` (renormalized 67/33).
- No discrepancy found between implementation and manuscript weights — both say 50/20/20/10. The only variance is the standalone two-indicator flow (HR+reaction only), which is explicitly documented as a renormalization.
- No test for alternative weights exists. `fuseStressScore` is not parameterized by weights, so testing alternative weights requires calling it with the fixed constants or copying the logic.

---

## 2. Exact file paths & relevant symbols

### C1 (sort by stress)
- `mindpulse-web/src/services/admin.ts` — `fetchAdminAccounts()` (line 391), `AdminAccountRow` (line 338: `latestScore`, `latestLevel`), `latestSessionsByUser` (line 39), `bandForScore` (line 10).
- `mindpulse-web/src/views/admin/AdminUsersView.tsx` — renders patient table (line 160-205), `filteredAccounts` useMemo (line 74).
- `mindpulse-web/src/services/studentCases.ts` — `fetchStudentCases()` (line 140), `StudentCaseRecord` (line 8: `status`, `score`, `trend`), `buildStudentCase` (line 93), `statusForScore` (line 82).
- `mindpulse-web/src/views/doctor/StudentCasesView.tsx` — `filteredStudents` useMemo (line 76), table render (line 158).
- `mindpulse-web/src/services/doctorDashboard.ts` — `fetchDoctorDashboardOverview()` (line 169), `cases.sort` (line 237) [already stress-sorted], `riskForScore` (line 110).
- `mindpulse-web/src/views/doctor/DoctorDashboardView.tsx` — "Recent Cases" panel (line 213).
- `mindpulse-web/src/services/adminRecords.ts` — `fetchRecordBundles()` (line 230), `buildBundles` (line 206: at-risk sorted by score desc line 224), `StudentRecordRow` (line 148).
- `mindpulse-web/src/views/admin/AdminRecordsView.tsx` — `filteredStudents` (line 165), `filteredAssessments` (line 145), `filteredAtRisk` (line 174).
- DB: `public.stress_sessions(score, stress_level, assessment_type, created_at, is_deleted)`, `public.profiles`.

### C2/C4/C5 (data model + preferences + reasons)
- `supabase/migrations/0001_canonical_schema.sql` — `public.profiles` (line 290), `public.stress_sessions` (line 376), RLS policies (line 626+).
- `supabase/migrations/0012_registration_fields.sql` — `handle_new_user()` trigger, registration metadata.
- `supabase/migrations/0019_survey_answers.sql` — `survey_answers` jsonb column.
- `supabase/migrations/0034_assessment_type_column.sql` — `assessment_type` column.
- `mindpulse-mobile/src/screens/auth/AuthScreen.tsx` — registration form + `signUp` data (line 462-478).
- `mindpulse-mobile/src/screens/onboarding/HealthSetupScreen.tsx` — profile upsert (line 402-412), existing jsonb arrays.
- `mindpulse-mobile/src/screens/patient/PatientProfileScreen.tsx` — profile view + `onOpenHealthSetup`.
- `mindpulse-mobile/src/screens/assessment/StressSurveyScreen.tsx` — survey Parts 1&2, `surveyAnswersSnapshot` (line 144), saves state (line 150).
- `mindpulse-mobile/src/screens/assessment/AssessmentResultScreen.tsx` — `LAUNCHER_ORDER` (line 40), `TOOL_UI` (line 44), `handleSaveResult` → `saveNewStressSession` (line 383), fusion card badges (lines 502-550).
- `mindpulse-mobile/src/services/dashboard.ts` — `saveNewStressSession()` (line 255), `fetchTodayStressSession()` (line 367), `levelForScore` (line 58).
- `mindpulse-mobile/src/services/selfCareTips.ts` — `SelfCareTip`, `ToolAction`, `tipsForBand` (line 318).
- `mindpulse-web/src/types/supabase.ts` — `Profile`, `StressSession`, `StressLevel` types.

### C6 (weights)
- `mindpulse-mobile/src/services/stressFormula.ts` — `fuseStressScore`, `FACE_STRESS`, component transforms.
- `mindpulse-web/src/services/assessmentOutcomes.ts` — web component stats.
- `mindpulse-mobile/src/screens/assessment/AssessmentResultScreen.tsx` — fusion UI + hardcoded badges.
- `mindpulse-mobile/src/screens/results/FinalStressScoreScreen.tsx` — standalone HR+reaction flow (renormalized 67/33).
- `mindpulse-mobile/src/theme` / i18n — copy only.

---

## 3. Recommended minimal change (per compliance)

### C1 — Sort patient lists by stress (no booking changes)
All changes are client-side (TypeScript/React); zero DB changes because `stress_level`/`score` already exist.

1. **Doctor `StudentCasesView`** (`studentCases.ts`): sort `fetchStudentCases()` result by `score` desc (High first), then name asc. Keep status filter intact. One-line `useMemo` sort in the view or in the service.
2. **Admin `AdminUsersView`** patient tab: in `fetchAdminAccounts`, attach `latestLevel`/`latestScore` (already done) and sort the returned `AdminAccountRow[]` by `latestScore` desc (nulls last), then `name` asc. Add an optional "Sort by stress" toggle defaulting ON for the Students tab.
3. **Admin `AdminRecordsView`**: `students` tab — sort `StudentRecordRow[]` by `score` desc. `assessments` tab — optional sort-by-level control (already has level filter). `at-risk` already sorted by score desc — no change.
4. **Doctor `DoctorDashboardView`**: "Recent Cases" already sorted — no change (document as evidence for panel).

Estimated effort: **Easy**. One developer. No DB migration. No RLS impact.

### C2 — Collect stress factors (research list to be supplied separately)
1. Add column `public.profiles.stress_relief_preferences text[] not null default '{}'` OR a dedicated per-session field. Decision needed (see open questions). Recommended minimal: reuse `survey_answers` jsonb on `stress_sessions` for per-assessment factors (C5 synergy), plus optional profile default.
2. Add a multi-select stress-factor question to `StressSurveyScreen.tsx` (Part 2 or a new step after Part 2), with options sourced from a constants file (research list, TBD by group). Store selected values in `state.surveyAnswersSnapshot` items and/or `stress_factors`.
3. Persist via `saveNewStressSession()` (already accepts `survey_answers`). No new API needed.
4. Display in `AssessmentResultScreen.tsx` (advisory/tools section) and optionally web `AdminResultsView` detail.

Estimated effort: **Moderate** (depends on research list availability). Two developers can split: data model + screen vs. report display.

### C4 — Personalize Bridge to Support card order
1. Add `public.profiles.stress_relief_preferences text[] not null default '{}'` (single column can serve both C2 default and C4 preferences — decision needed; see dependencies).
2. Registration (`AuthScreen.tsx`) or HealthSetup (`HealthSetupScreen.tsx`): add optional multi-select "Preferred stress-relief activities" mapped to the 5 tools (breathe/music/exercise/journal/pause). Write to `profiles.stress_relief_preferences`.
3. `AssessmentResultScreen.tsx`: read preferences (via `fetchDashboardData` profile or a dedicated profiles select), build ordered launcher list = `[preferences..., remaining default order...]`, dedupe, cap at 5. All 5 cards remain accessible (unpicked ones render after preferred ones).
4. Edge cases: no preferences → default `LAUNCHER_ORDER`; existing accounts → default order until they set preferences; multiple preferences → rule-based priority in listed order.
5. Profile screen (`PatientProfileScreen`): add an edit row to view/change preferences (reuses HealthSetup-style multi-select).

Estimated effort: **Easy–Moderate**. One developer. No DB migration beyond one column. No disruption to registration/login (optional field, default empty).

### C5 — Reason for stress in assessment report
Shares the stress-factor collection mechanism with C2 (do not build twice).
1. Collect stress-factor selection during assessment (C2 step 2). Store per-session in `stress_sessions.survey_answers` (jsonb, existing) — no new column strictly required; or add `stress_factors text[]` to `stress_sessions` for cleaner querying.
2. Display selected reasons in `AssessmentResultScreen.tsx` (e.g., under the advisory card or fusion card) and in web `AdminResultsView`/`AdminAssessmentView` detail modal.
3. Per-assessment (not permanent profile): each session carries its own factors; historical sessions keep what they had.

Estimated effort: **Easy–Moderate** if combined with C2. **Moderate** standalone.

### C6 — Justify weights (analysis, no code change required)
No code change needed unless the group wants configurable weights. Recommended:
1. Document the derivation: survey (PSS-10, validated, 0–100) gets 0.5 as the primary self-report; HR (physiological) 0.2; face (on-device expression) 0.2; reaction (behavioral) 0.1 as the weakest single correlate.
2. Verify behavior under alternative weights without modifying the system: write a throwaway script (or Jest test) importing `fuseStressScore` / replicating the transform with custom weights and comparing output bands across sample sessions. No production change.
3. Note the standalone flow discrepancy (FinalStressScoreScreen uses HR+reaction only, 67/33) — document it as an explicit renormalization, not a bug.

Estimated effort: **Easy**. One developer (documentation + verification script). No production risk.

---

## 4. Dependencies between compliances

- **C2 and C5 share one mechanism.** The stress-factor multi-select (C2) IS the stress-reason collection (C5). Implement once: a single question + storage (`survey_answers` jsonb or new column) + display in both mobile result screen and (optionally) web results. Do NOT build two separate fields.
- **C4 preference column vs C2 factor column.** If both use `profiles.stress_relief_preferences text[]`, one DB column serves both (C4 = UI preferences, C2/C5 = per-session reported factors stored on the session). Risk of semantic confusion; recommend keeping them distinct conceptually even if stored in related places. Decision needed (open question #1).
- **C1 depends on nothing** — pure frontend sort on existing `latestLevel`/`score`.
- **C6 depends on nothing** — analysis/documentation.
- C4 and C2/C5 both touch `AuthScreen`/`HealthSetupScreen` and `profiles` — coordinate to avoid duplicate form edits. One developer should own all `profiles` schema + registration/onboarding changes; another owns assessment-screen collection; a third owns report/display.

---

## 5. Potential risks / things that might break

1. **RLS on `profiles` / `stress_sessions`.** Adding columns is safe (new columns default to `{}`, readable by owner via existing policies). But if a new table or new RLS-relevant column is added, policies must be reviewed. Minimal risk if we only add columns with defaults and keep existing select policies.
2. **`fetchAllRows` 1000-row PostgREST cap.** Admin lists paginate internally (`services/admin.ts:57-83`). Client-side stress sorting must happen AFTER the full fetch (already the case — all rows are fetched into memory). Fine for typical capstone data volumes; document the assumption.
3. **Daily vs. supplementary session semantics.** C1 sorting must use the latest **daily** session (consistent with `buildStudentCase` / `buildRecord` / `buildBundles`), not the absolute latest row, otherwise supplementary-only users mis-rank.
4. **Existing records have NULL `stress_level`.** Pre-0001 or legacy sessions may lack `stress_level`. Sorting must treat nulls as "no assessment" / last, not crash. `levelForScore` handles null score → null band.
5. **Hardcoded fusion badges vs. renormalization.** If the group later makes weights configurable, `AssessmentResultScreen.tsx` badges (50/20/20/10) and `FinalStressScoreScreen.tsx` (67/33) would drift. For now, leave hardcoded; document.
6. **Registration/login disruption.** C4/C2 changes to `AuthScreen`/`HealthSetupScreen` must remain optional (default empty array) and non-blocking; sign-up must succeed even if preference save fails (pattern already used for profile upsert in `AuthScreen:507-524`).
7. **Multiple assessment records per user.** C5 "per-assessment reasons" means `survey_answers`/factors live on `stress_sessions`, not `profiles`. Do NOT denormalize reasons onto `profiles` (would break per-assessment semantics).
8. **i18n compilation.** Any new `SelfCareTipId` or survey question key added to `services/selfCareTips.ts` or i18n dictionaries requires all three locales (en/fil/ceb) to compile (noted in `selfCareTips.ts:39`). Keep research-factor labels in a local constants file, not the tip bank, unless adding localized tips.

---

## 6. Estimated implementation effort

| Compliance | Effort | Primary files | DB migration? |
|---|---|---|---|
| C1 Sort by stress | Easy | `services/studentCases.ts`, `services/admin.ts`, `views/doctor/StudentCasesView.tsx`, `views/admin/AdminUsersView.tsx` | No |
| C2 Stress factors | Moderate | `services/dashboard.ts`, `screens/assessment/StressSurveyScreen.tsx`, `screens/assessment/AssessmentResultScreen.tsx`, `supabase/migrations/` | Yes (1 column or jsonb reuse) |
| C4 Personalize cards | Easy–Moderate | `supabase/migrations/`, `screens/auth/AuthScreen.tsx` or `screens/onboarding/HealthSetupScreen.tsx`, `screens/assessment/AssessmentResultScreen.tsx`, `screens/patient/PatientProfileScreen.tsx` | Yes (1 column) |
| C5 Reason in report | Easy–Moderate (shared with C2) | `screens/assessment/AssessmentResultScreen.tsx`, `services/admin.ts` (`AdminResultRow`), `views/admin/AdminResultsView.tsx` | Shares C2 |
| C6 Justify weights | Easy | Documentation + throwaway test script | No |

No hour/day/week estimates provided per planning conventions; effort is relative (Easy / Moderate / Difficult).

---

## 7. Recommended implementation order (3–4 day deadline)

**Day 1:** C1 (stress sorting across doctor+admin lists) + C6 (weight documentation + verification script). These are independent, low-risk, and produce visible panel evidence immediately.
**Day 2:** C2 + C5 shared data model + collection (stress-factor question in assessment flow, storage per session). One developer owns schema + registration/onboarding; another owns the assessment-screen question.
**Day 3:** C4 (preference field + dynamic card reorder in `AssessmentResultScreen`). Can start Day 2 afternoon once the `profiles` preference column exists.
**Day 4:** Buffer / cross-view display in web reports + regression testing + panel demo prep.

If only 3 days: drop web-report display of reasons (C5 web) and keep C5 mobile-only; C6 remains documentation-only.

---

## 8. Tasks that can be performed independently (no merge conflicts)

| Member | Task | Files touched |
|---|---|---|
| A | C1 sorting (doctor + admin lists) | `services/studentCases.ts`, `services/admin.ts`, `views/doctor/StudentCasesView.tsx`, `views/admin/AdminUsersView.tsx`, `views/admin/AdminRecordsView.tsx` |
| B | C6 weight justification (docs + test script) | `services/stressFormula.ts` (read-only), new scratch test file, docs |
| C | C2/C5 data model + migration + assessment question | `supabase/migrations/` (new), `screens/assessment/StressSurveyScreen.tsx`, `services/dashboard.ts` |
| D | C4 preferences + card reorder | `supabase/migrations/` (coordinate with C on column), `screens/auth/AuthScreen.tsx` or `screens/onboarding/HealthSetupScreen.tsx`, `screens/assessment/AssessmentResultScreen.tsx` |

**Conflict note:** C and D both touch `supabase/migrations/` and `profiles`. C and D must agree on a single migration file and column name before either writes. A and B are fully independent. C's assessment-screen work and D's card-reorder work both touch `AssessmentResultScreen.tsx` — C (reasons display) and D (launcher reorder) should coordinate on that file or split by section (C = advisory/reasons block; D = tools launcher block).

---

## 9. Open questions requiring group clarification

1. **Single `profiles` preference column vs. separate C2/C4 columns?** Recommend: one `profiles.stress_relief_preferences text[]` for C4 (UI card order), and store per-assessment stress factors on `stress_sessions.survey_answers` (C2/C5) — avoids overloading profile semantics. Confirm.
2. **Where to collect stress-factor preferences?** Registration (`AuthScreen`), Health Setup (`HealthSetupScreen`), or a new profile-settings row? Registration captures it earliest but lengthens sign-up; Health Setup is already the health-background wizard and is revisitable. Recommend Health Setup + optional profile row.
3. **Research factor list.** C2 requires the actual Cebu City stress factors (categories/options). Group must supply the list before the assessment-screen question can be built. We will NOT invent findings.
4. **Web display of reasons (C5)?** Panel said "include in the assessment report." Confirm whether the mobile `AssessmentResultScreen` suffices or if web `AdminResultsView`/`AdminAssessmentView` detail must also show reasons.
5. **Configurable fusion weights (C6)?** Panel asked to explain/justify, not change. Confirm no production change to weights — only documentation + optional verification script.
6. **Stress sorting default ON for all doctor/admin lists, or user-toggle?** Recommend default ON for Students/At-Risk tabs, off (or neutral) for Doctors tab (where stress is not applicable). Confirm.

---

## Validation plan (pre-deadline)

- Run TypeScript checks: `npx tsc --noEmit` in `mindpulse-mobile` and `CI=true npx react-scripts build` (or `tsc`) in `mindpulse-web`.
- Run existing test suites: `npm test` in `mindpulse-mobile` (jest) and `mindpulse-web` (react-scripts test). Existing tests: `studentCases.test`? (none found), `StressAssessmentHubScreen.test.tsx`, `StressSurveyScreen.test.tsx`, `FinalStressScoreScreen` (none), `stressFormula.test.ts`, `dashboard.test.ts`.
- Verify C1 sorting visually: High-stress patients first in `StudentCasesView` and `AdminUsersView` (Students tab).
- Verify C4: with a preference set, the corresponding launcher card appears first; all 5 cards still render; no preferences → default order.
- Verify C5: a saved session carries selected factors; they appear in `AssessmentResultScreen`.
- Verify C6: `fuseStressScore` output unchanged; alternative-weight scratch script produces expected band shifts.

**Plan file:** `.kilo/plans/1795960000000-mindpulse-panel-compliance-plan.md`

This plan is implementation-ready. No source files have been modified. An implementation-capable agent can now execute the tasks above.