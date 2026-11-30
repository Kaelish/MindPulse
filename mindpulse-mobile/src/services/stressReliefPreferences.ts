/**
 * Personalized "Bridge to Support" ordering (Compliance C4).
 *
 * A profile-based personalization feature: the patient declares their
 * hobbies and interests during Health Background setup, and the result
 * screen then renders those launcher cards FIRST, in the order they picked
 * them, leaving every remaining card in the long-standing default order.
 * The declared interests prioritize relevant suggestions — they are not an
 * AI recommendation system and never claim clinical effectiveness.
 *
 * Display ordering ONLY. Nothing in this module is ever read by
 * services/stressFormula.ts or services/selfCareTips.ts, so a preference can
 * never move the fused score (50/20/20/10), its High >60 / Moderate >35 /
 * Low ≤35 bands, or which tips a band offers — a preference only answers
 * "in which order do we show the cards that are already eligible".
 *
 * Stored in profiles.stress_relief_preferences (text[], migration 0050) as
 * stable activity ids — never translated labels. Keep these aligned:
 *   - labels (on screen): src/i18n/{en,fil,ceb}.ts → healthSetup.relax.options
 *   - the question:       src/screens/onboarding/HealthSetupScreen.tsx
 *
 * Ordering contract (pinned in stressReliefPreferences.test.ts):
 *   ['music']                → music, breathe, exercise, journal, pause
 *   ['music','journal']      → music, journal, breathe, exercise, pause
 *   [] / null / unreadable   → the default order, untouched
 */
import { supabase } from '../supabase/client';
import { requireUser } from './session';
import type { ToolAction } from './selfCareTips';

/**
 * The five activities the patient can nominate, in the order the Health
 * Setup question lists them (the hobbies/interests revision). These ids are
 * the persisted contract — same set as ToolAction, never renamed.
 */
export const STRESS_RELIEF_PREFERENCE_IDS = [
  'music',
  'exercise',
  'journal',
  'breathe',
  'pause',
] as const;

export type StressReliefPreferenceId = (typeof STRESS_RELIEF_PREFERENCE_IDS)[number];

/**
 * The launcher order the app has always used when a patient has no saved
 * preferences (and for every profile that predates migration 0050).
 * Moved here from AssessmentResultScreen so the ordering helper and its tests
 * share one definition; the value is unchanged.
 */
export const DEFAULT_LAUNCHER_ORDER = [
  'breathe',
  'music',
  'exercise',
  'journal',
  'pause',
] as const satisfies readonly ToolAction[];

export const isStressReliefPreferenceId = (value: unknown): value is StressReliefPreferenceId =>
  typeof value === 'string' &&
  (STRESS_RELIEF_PREFERENCE_IDS as readonly string[]).includes(value);

/**
 * Tolerant read of whatever is on the column: null, an absent column (row
 * fetched before migration 0050), duplicates, junk values or a future app
 * version's unknown ids must all come back as a clean list of known ids in
 * first-occurrence order instead of throwing — a result screen must never
 * crash on a malformed profile.
 */
export const sanitizeStressReliefPreferences = (raw: unknown): StressReliefPreferenceId[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: StressReliefPreferenceId[] = [];
  for (const value of raw) {
    if (!isStressReliefPreferenceId(value)) continue;
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
};

/**
 * Toggle semantics of the question: selecting appends to the END (so the
 * order always reflects the order the patient picked), deselecting removes,
 * and re-selecting a removed activity moves it to the end again.
 */
export const togglePreference = (
  current: readonly string[],
  id: StressReliefPreferenceId,
): string[] => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);

/**
 * Reorder the launcher actions that are ALREADY eligible for display:
 * saved preferences come first in their saved order, everything else keeps
 * the order it was given (the default order). Pure — no card is ever added,
 * removed or duplicated, and the input array is not mutated.
 *
 * `eligible` is always the filtered `DEFAULT_LAUNCHER_ORDER` from the result
 * screen, so this helper reorders the existing set and can never bypass a
 * band's visibility/actionability rules.
 */
export const orderLauncherActions = <T extends string>(
  eligible: readonly T[],
  preferences: readonly unknown[],
): T[] => {
  const pool = [...eligible];
  const ordered: T[] = [];
  for (const id of sanitizeStressReliefPreferences(preferences)) {
    const index = pool.indexOf(id as T);
    if (index === -1) continue; // not eligible for this band → skip, never invent a card
    ordered.push(...pool.splice(index, 1));
  }
  return [...ordered, ...pool];
};

/** Upper bound on the one profile read that gates the result screen's order. */
const FETCH_TIMEOUT_MS = 4000;

/** Accepts the Supabase query builder — a `PromiseLike`, not a full `Promise`. */
const withTimeout = <T>(promise: PromiseLike<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('stress-relief preferences timed out')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

/**
 * The signed-in patient's saved preferences. One read per result screen mount
 * (never per card, never during render) and it NEVER rejects: a missing
 * column, a failed request, an expired session or a timeout all resolve to
 * `[]`, which the caller reads as "use the default order". That is what keeps
 * the existing assessment result behaviour intact when retrieval fails.
 */
export const fetchStressReliefPreferences = async (): Promise<StressReliefPreferenceId[]> => {
  try {
    const user = await requireUser();
    const { data, error } = await withTimeout(
      supabase
        .from('profiles')
        .select('stress_relief_preferences')
        .eq('id', user.id)
        .maybeSingle(),
      FETCH_TIMEOUT_MS,
    );
    if (error) return [];
    return sanitizeStressReliefPreferences(data?.stress_relief_preferences);
  } catch {
    // Offline / pre-migration / signed out → default order, no crash.
    return [];
  }
};
