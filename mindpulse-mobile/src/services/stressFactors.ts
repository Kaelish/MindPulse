/**
 * Self-reported stress factors (Compliance C2 + C5).
 *
 * Eight Cebu-research categories the patient picks themselves during Part 3
 * of the daily survey. They are CONTEXT ONLY: nothing in this module is ever
 * read by services/stressFormula.ts, so a selection can never move the fused
 * score (50/20/20/10) or its High >60 / Moderate >35 / Low ≤35 bands.
 *
 * Stored per session inside stress_sessions.survey_answers (jsonb) as a
 * sibling of `items` — never in profiles — so RLS, soft delete and account
 * deletion keep covering it with no schema change (migration 0019 contract).
 *
 * The ids below are the persisted contract. Keep these aligned:
 *   - labels (on screen): src/i18n/{en,fil,ceb}.ts → survey.factors.options
 *   - web mirror:        mindpulse-web/src/services/stressFactors.ts
 */

/** The eight research-informed categories, in the order they are shown. */
export const STRESS_FACTOR_IDS = [
  'academics',
  'living_costs',
  'school_work_expenses',
  'workload',
  'time_scheduling',
  'sleep_health',
  'commute',
  'social_support',
] as const;

export type StressFactorId = (typeof STRESS_FACTOR_IDS)[number];

/** Catch-all choice; may carry an optional short free-text note. */
export const OTHER_FACTOR_ID = 'other';

/** Exclusive choice — selecting it clears every other selection. */
export const DECLINE_FACTOR_ID = 'prefer_not_to_say';

/** Free-text cap for `otherText`, enforced here and on the input itself. */
export const MAX_OTHER_TEXT_LENGTH = 120;

/** What gets written into survey_answers.stressFactors. */
export interface StressFactorsSnapshot {
  /** Category ids in display order, plus `other` when the catch-all was used. */
  selected: string[];
  /** Present only when `other` is selected and the patient typed something. */
  otherText?: string;
  /** True = "Prefer not to say" (an empty `selected` by definition). */
  declined: boolean;
}

/** Trim, collapse whitespace and cap the free text; '' when nothing usable. */
export const normalizeOtherText = (value?: string | null): string =>
  (value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_OTHER_TEXT_LENGTH);

/**
 * Build the snapshot written into survey_answers.
 *
 * Returns null when there is nothing to record (nothing selected and not
 * declined) so the key stays absent rather than storing an empty object.
 * Unknown ids are dropped — only the eight categories plus `other` survive.
 */
export const buildStressFactors = (
  selectedIds: readonly string[],
  otherText?: string | null,
  declined = false,
): StressFactorsSnapshot | null => {
  if (declined) return { selected: [], declined: true };

  const wanted = new Set(selectedIds);
  const selected: string[] = STRESS_FACTOR_IDS.filter((id) => wanted.has(id));
  if (wanted.has(OTHER_FACTOR_ID)) selected.push(OTHER_FACTOR_ID);
  if (selected.length === 0) return null;

  const snapshot: StressFactorsSnapshot = { selected, declined: false };
  if (selected.includes(OTHER_FACTOR_ID)) {
    const text = normalizeOtherText(otherText);
    if (text) snapshot.otherText = text;
  }
  return snapshot;
};

/**
 * Tolerant read of whatever is on survey_answers: null, legacy rows from
 * before this feature, or malformed jsonb must all come back as null instead
 * of throwing — a report must never crash on an old session.
 */
export const readStressFactors = (source: unknown): StressFactorsSnapshot | null => {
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
  // Empty + not declined is not a state buildStressFactors can produce —
  // treat it as absent data rather than rendering an empty section.
  if (ids.length === 0 && !isDeclined) return null;

  const snapshot: StressFactorsSnapshot = { selected: ids, declined: isDeclined };
  if (typeof otherText === 'string') {
    const text = normalizeOtherText(otherText);
    if (text) snapshot.otherText = text;
  }
  return snapshot;
};

/**
 * Labels for display, in selection order. Ids from a future app version that
 * this build does not know are dropped instead of being rendered raw.
 */
export const stressFactorLabels = (
  snapshot: StressFactorsSnapshot | null,
  labels: Readonly<Record<string, string | undefined>>,
): string[] => {
  if (!snapshot || snapshot.declined) return [];
  return snapshot.selected
    .map((id) => labels[id])
    .filter((label): label is string => typeof label === 'string' && label.length > 0);
};

/** What a report surface should render, or null when the section is hidden. */
export interface StressFactorDisplay {
  /** Category labels in selection order (already localized by the caller). */
  chips: string[];
  /** Free text behind "Other", when the patient typed one. */
  otherText: string | null;
  /** True → render the "preferred not to say" line instead of chips. */
  declined: boolean;
}

/**
 * Single source of truth for how the result card and the session-detail
 * modal present the factors (C5): chips + optional Other note, an explicit
 * declined line, or null for legacy/absent/malformed data so old sessions
 * never render an empty section.
 */
export const stressFactorDisplay = (
  snapshot: StressFactorsSnapshot | null,
  labels: Readonly<Record<string, string | undefined>>,
  otherLabel: string,
): StressFactorDisplay | null => {
  if (!snapshot) return null;
  if (snapshot.declined) return { chips: [], otherText: null, declined: true };
  const chips = stressFactorLabels(snapshot, labels);
  // "Other" tapped without a note still deserves a chip of its own — unless
  // the label map already resolved the id (the web map ships `other` too).
  if (snapshot.selected.includes(OTHER_FACTOR_ID) && !snapshot.otherText && !chips.includes(otherLabel)) {
    chips.push(otherLabel);
  }
  return { chips, otherText: snapshot.otherText ?? null, declined: false };
};
