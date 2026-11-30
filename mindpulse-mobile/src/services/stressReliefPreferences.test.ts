/**
 * C4 — personalized "Bridge to Support" ordering.
 *
 * Three contracts are pinned here:
 *
 *  1. SELECTION — picking appends, re-picking a removed activity lands at the
 *     end, deselecting removes, and skipping leaves an empty list (which the
 *     result screen reads as "use the default order").
 *  2. SORTING — preferences are hoisted in pick order, the untouched remainder
 *     keeps the historical default order, and no card is ever duplicated,
 *     dropped or invented. The tip bank's visibility rules stay authoritative:
 *     reordering only ever touches what is already eligible for the band.
 *  3. PERSISTENCE — the single profile read resolves to clean ids and NEVER
 *     rejects (error / missing column / no session / malformed value → []),
 *     so a failed retrieval can never break an assessment result.
 */
import { supabase } from '../supabase/client';
import { requireUser } from './session';
import { actionableTipsFor } from './selfCareTips';
import {
  DEFAULT_LAUNCHER_ORDER,
  STRESS_RELIEF_PREFERENCE_IDS,
  StressReliefPreferenceId,
  fetchStressReliefPreferences,
  orderLauncherActions,
  sanitizeStressReliefPreferences,
  togglePreference,
} from './stressReliefPreferences';

jest.mock('../supabase/client', () => ({ supabase: { from: jest.fn() } }));
jest.mock('./session', () => ({ requireUser: jest.fn() }));

/**
 * Exactly how AssessmentResultScreen builds the list: filter the default
 * order by the band's actionable tool tips, then apply the preferences.
 */
const screenOrder = (preferences: readonly unknown[]): string[] =>
  orderLauncherActions([...DEFAULT_LAUNCHER_ORDER], preferences);

/* ─────────── Preference selection ─────────── */

describe('togglePreference', () => {
  it('selects a single activity', () => {
    expect(togglePreference([], 'music')).toEqual(['music']);
  });

  it('accumulates multiple activities in tap order', () => {
    let prefs: string[] = [];
    prefs = togglePreference(prefs, 'music');
    prefs = togglePreference(prefs, 'journal');
    prefs = togglePreference(prefs, 'exercise');
    expect(prefs).toEqual(['music', 'journal', 'exercise']);
  });

  it('deselects an already selected activity', () => {
    let prefs = ['music', 'journal'];
    prefs = togglePreference(prefs, 'music');
    expect(prefs).toEqual(['journal']);
  });

  it('re-appends a reselected activity at the END of the order', () => {
    let prefs = ['music', 'journal'];
    prefs = togglePreference(prefs, 'music'); // deselect
    prefs = togglePreference(prefs, 'music'); // reselect
    expect(prefs).toEqual(['journal', 'music']);
  });

  it('stays empty when the question is skipped entirely', () => {
    const prefs: string[] = [];
    // Skipping means toggle is simply never called.
    expect(prefs).toEqual([]);
    expect(sanitizeStressReliefPreferences(prefs)).toEqual([]);
  });

  it('never mutates the previous list', () => {
    const before: string[] = ['music'];
    togglePreference(before, 'journal');
    expect(before).toEqual(['music']);
  });
});

/* ─────────── Card sorting ─────────── */

describe('orderLauncherActions', () => {
  it('puts a single preference first (spec example 1)', () => {
    expect(screenOrder(['music'])).toEqual([
      'music',
      'breathe',
      'exercise',
      'journal',
      'pause',
    ]);
  });

  it('keeps multiple preferences in pick order (spec example 2)', () => {
    expect(screenOrder(['music', 'journal'])).toEqual([
      'music',
      'journal',
      'breathe',
      'exercise',
      'pause',
    ]);
  });

  it('reorders non-leading preferences too (spec example 3)', () => {
    expect(screenOrder(['exercise', 'pause'])).toEqual([
      'exercise',
      'pause',
      'breathe',
      'music',
      'journal',
    ]);
  });

  it('preserves the exact default order when nothing is saved (spec example 4)', () => {
    expect(screenOrder([])).toEqual([...DEFAULT_LAUNCHER_ORDER]);
    expect(screenOrder(null)).toEqual([...DEFAULT_LAUNCHER_ORDER]);
    expect(screenOrder(undefined)).toEqual([...DEFAULT_LAUNCHER_ORDER]);
  });

  it('keeps every unselected card in its original relative order', () => {
    const defaultOrder = [...DEFAULT_LAUNCHER_ORDER];
    const preferred: StressReliefPreferenceId[] = ['journal', 'exercise'];
    const ordered = screenOrder(preferred);
    const unselected = ordered.filter((action) => !preferred.includes(action as StressReliefPreferenceId));
    expect(unselected).toEqual(defaultOrder.filter((action) => !preferred.includes(action)));
  });

  it('never duplicates or drops a card', () => {
    const cases: unknown[][] = [
      ['music'],
      ['music', 'music'], // duplicate ids in storage
      ['music', 'journal', 'breathe', 'exercise', 'pause'], // all five
      ['journal', 'unknown-id', null, 7], // junk must not surface
      [],
    ];
    for (const prefs of cases) {
      const ordered = screenOrder(prefs);
      expect(ordered).toHaveLength(DEFAULT_LAUNCHER_ORDER.length);
      expect([...ordered].sort()).toEqual([...DEFAULT_LAUNCHER_ORDER].sort());
    }
  });

  it('does not disturb the original array it was given', () => {
    const eligible: string[] = ['breathe', 'music'];
    orderLauncherActions(eligible, ['music']);
    expect(eligible).toEqual(['breathe', 'music']);
  });

  it('only reorders cards that are already eligible — never introduces one', () => {
    // A preference for an action the caller filtered out must stay filtered:
    // band visibility/actionability rules keep the final say.
    expect(orderLauncherActions(['breathe', 'journal'], ['music', 'journal'])).toEqual([
      'journal',
      'breathe',
    ]);
    expect(orderLauncherActions([], ['music'])).toEqual([]);
  });

  it('leaves every band’s eligible set (and its members) unchanged', () => {
    // Mirrors the result screen: LAUNCHER_ORDER filtered by actionableTipsFor.
    for (const band of ['low', 'moderate', 'high'] as const) {
      const eligible = DEFAULT_LAUNCHER_ORDER.filter((action) =>
        actionableTipsFor(band).some((tip) => tip.action === action),
      );
      for (const prefs of [['music'], ['journal', 'pause'], ['breathe', 'music', 'journal']]) {
        const ordered = orderLauncherActions(eligible, prefs);
        expect([...ordered].sort()).toEqual([...eligible].sort());
        expect(ordered).toHaveLength(eligible.length);
      }
      // Preference picks that this band does not offer are simply ignored.
      expect(orderLauncherActions(eligible, ['not-a-real-action'])).toEqual([...eligible]);
    }
  });

  it('maps every preference id to a real Bridge to Support card', () => {
    // The persisted ids are exactly the launcher's five cards (identity
    // mapping: the `music` interest hoists the Calming Music card, etc.).
    expect([...STRESS_RELIEF_PREFERENCE_IDS].sort()).toEqual([...DEFAULT_LAUNCHER_ORDER].sort());
    // And each one is offered by at least one band's tip bank, so a pick can
    // always surface as a card under the existing eligibility rules.
    const offered = new Set(
      (['low', 'moderate', 'high'] as const).flatMap((band) =>
        actionableTipsFor(band).map((tip) => tip.action),
      ),
    );
    for (const id of STRESS_RELIEF_PREFERENCE_IDS) {
      expect(offered).toContain(id);
    }
  });
});

/* ─────────── Tolerant reads ─────────── */

describe('sanitizeStressReliefPreferences', () => {
  it('drops unknown ids, duplicates and non-strings, keeping pick order', () => {
    expect(
      sanitizeStressReliefPreferences(['journal', 'music', 'journal', 3, null, 'bogus', 'music']),
    ).toEqual(['journal', 'music']);
  });

  it('accepts the canonical ids in any order', () => {
    expect(sanitizeStressReliefPreferences([...STRESS_RELIEF_PREFERENCE_IDS])).toEqual([
      ...STRESS_RELIEF_PREFERENCE_IDS,
    ]);
  });

  it('returns [] for missing or malformed profile values instead of throwing', () => {
    for (const bad of [null, undefined, 'music', 42, { music: true }, {}]) {
      expect(sanitizeStressReliefPreferences(bad)).toEqual([]);
    }
  });
});

/* ─────────── Persistence ─────────── */

describe('fetchStressReliefPreferences', () => {
  const maybeSingle = jest.fn();
  const eq = jest.fn(() => ({ maybeSingle }));
  const select = jest.fn(() => ({ eq }));
  const mockFrom = supabase.from as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockFrom.mockReturnValue({ select });
    (requireUser as jest.Mock).mockResolvedValue({ id: 'user-1' });
  });

  it('reads the saved ids from the profile with a single query', async () => {
    maybeSingle.mockResolvedValue({
      data: { stress_relief_preferences: ['music', 'journal'] },
      error: null,
    });

    await expect(fetchStressReliefPreferences()).resolves.toEqual(['music', 'journal']);
    expect(select).toHaveBeenCalledTimes(1);
    expect(select).toHaveBeenCalledWith('stress_relief_preferences');
    expect(eq).toHaveBeenCalledWith('id', 'user-1');
  });

  it('sanitizes what it reads', async () => {
    maybeSingle.mockResolvedValue({
      data: { stress_relief_preferences: ['music', 'music', 'nope'] },
      error: null,
    });

    await expect(fetchStressReliefPreferences()).resolves.toEqual(['music']);
  });

  it('falls back to [] when the request errors (e.g. column not migrated yet)', async () => {
    maybeSingle.mockResolvedValue({
      data: null,
      error: { message: 'column profiles.stress_relief_preferences does not exist' },
    });

    await expect(fetchStressReliefPreferences()).resolves.toEqual([]);
  });

  it('falls back to [] for existing profiles without the value', async () => {
    maybeSingle.mockResolvedValue({ data: { stress_relief_preferences: null }, error: null });
    await expect(fetchStressReliefPreferences()).resolves.toEqual([]);
  });

  it('falls back to [] when there is no session', async () => {
    (requireUser as jest.Mock).mockRejectedValue(new Error('session expired'));
    await expect(fetchStressReliefPreferences()).resolves.toEqual([]);
  });

  it('never rejects — a broken query must not reach the result screen as a throw', async () => {
    mockFrom.mockImplementation(() => {
      throw new Error('network down');
    });
    await expect(fetchStressReliefPreferences()).resolves.toEqual([]);
  });
});
