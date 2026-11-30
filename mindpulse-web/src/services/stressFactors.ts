/**
 * Self-reported stress factors (Compliance C2 + C5) — web mirror.
 *
 * Keep in sync with:
 *   - mindpulse-mobile/src/services/stressFactors.ts (ids + rules)
 *   - mindpulse-mobile/src/i18n/en.ts → survey.factors.options (labels)
 *
 * The data lives inside stress_sessions.survey_answers.stressFactors (jsonb,
 * migration 0019 contract) — this module only reads it. Nothing here feeds a
 * score, band or model: the factors are the patient's own report, shown as
 * context in admin and doctor assessment details.
 */

/** English labels for the eight categories plus the "Other" catch-all. */
export const STRESS_FACTOR_LABELS: Record<string, string> = {
  academics: 'Schoolwork & Academics',
  living_costs: 'Everyday Living Costs',
  school_work_expenses: 'School & Work Expenses',
  workload: 'Workload & Job Demands',
  time_scheduling: 'Time & Scheduling',
  sleep_health: 'Sleep & Personal Health',
  commute: 'Commute & Transport',
  social_support: 'Social Life & Support',
  other: 'Other',
};

/** Display-ready view of one session's reported factors. */
export interface StressFactorsView {
  /** Labels in the order the patient saw them; unknown ids are dropped. */
  labels: string[];
  /** Free text behind the "Other" choice, when the patient typed one. */
  otherText: string | null;
  /** True = the patient answered "Prefer not to say". */
  declined: boolean;
}

/** Same cap the patient app enforces on the free-text field. */
const MAX_OTHER_TEXT_LENGTH = 120;

/**
 * Tolerant read of survey_answers: null, sessions saved before this feature,
 * and malformed jsonb all come back as null instead of throwing — a report
 * must never crash on an old session.
 */
export const readStressFactors = (source: unknown): StressFactorsView | null => {
  if (!source || typeof source !== 'object') return null;
  const raw = (source as { stressFactors?: unknown }).stressFactors;
  if (!raw || typeof raw !== 'object') return null;

  const { selected, otherText, declined } = raw as {
    selected?: unknown;
    otherText?: unknown;
    declined?: unknown;
  };
  if (!Array.isArray(selected)) return null;

  const ids = selected.filter((id): id is string => typeof id === 'string');
  const isDeclined = declined === true;
  // Empty + not declined is not a state the app can produce — treat it as
  // absent data rather than rendering an empty section.
  if (ids.length === 0 && !isDeclined) return null;

  const labels = ids
    .map((id) => STRESS_FACTOR_LABELS[id])
    .filter((label): label is string => typeof label === 'string' && label.length > 0);

  const text =
    typeof otherText === 'string'
      ? otherText.replace(/\s+/g, ' ').trim().slice(0, MAX_OTHER_TEXT_LENGTH)
      : '';

  return { labels, otherText: text || null, declined: isDeclined };
};

/**
 * One-line rendering for detail grids: "A, B, Other: note" — or the explicit
 * "Prefer not to say" / em-dash for declined and absent data.
 */
export const formatStressFactors = (view: StressFactorsView | null): string => {
  if (!view) return '—';
  if (view.declined) return 'Prefer not to say';
  const parts = view.labels.map((label) =>
    label === 'Other' && view.otherText ? `Other: ${view.otherText}` : label,
  );
  return parts.length ? parts.join(', ') : '—';
};
