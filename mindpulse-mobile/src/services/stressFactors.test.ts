/**
 * Contract tests for the self-reported stress factors (C2/C5).
 *
 * These ids are the persisted jsonb contract (stress_sessions.survey_answers
 * → stressFactors), and the build/read helpers are what both report surfaces
 * rely on to stay tolerant of legacy and malformed rows. Nothing here touches
 * scoring: services/stressFormula.ts has no import from this module.
 */
import {
  buildStressFactors,
  DECLINE_FACTOR_ID,
  MAX_OTHER_TEXT_LENGTH,
  normalizeOtherText,
  OTHER_FACTOR_ID,
  readStressFactors,
  STRESS_FACTOR_IDS,
  stressFactorDisplay,
  stressFactorLabels,
} from './stressFactors';

// The RN tsconfig does not ship node typings, but jest runs this file as
// CommonJS, so __dirname exists at runtime.
declare const __dirname: string;

const LABELS: Record<string, string> = {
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

describe('buildStressFactors', () => {
  test('keeps the eight categories in canonical display order', () => {
    const snapshot = buildStressFactors(['commute', 'academics', 'workload']);
    expect(snapshot).toEqual({
      selected: ['academics', 'workload', 'commute'],
      declined: false,
    });
  });

  test('appends the "other" catch-all last and carries its note', () => {
    const snapshot = buildStressFactors(['social_support', OTHER_FACTOR_ID], '  family   drama  ');
    expect(snapshot).toEqual({
      selected: ['social_support', 'other'],
      otherText: 'family drama',
      declined: false,
    });
  });

  test('stores no note when "other" is picked with an empty field', () => {
    expect(buildStressFactors([OTHER_FACTOR_ID], '   ')).toEqual({
      selected: ['other'],
      declined: false,
    });
  });

  test('"Prefer not to say" wins over every selection', () => {
    expect(buildStressFactors(['academics', 'commute'], 'x', true)).toEqual({
      selected: [],
      declined: true,
    });
  });

  test('returns null when there is nothing to record', () => {
    expect(buildStressFactors([], '')).toBeNull();
    expect(buildStressFactors([], null, false)).toBeNull();
  });

  test('drops unknown ids from a future app version', () => {
    expect(buildStressFactors(['academics', 'romance', 'gig_work'])).toEqual({
      selected: ['academics'],
      declined: false,
    });
  });

  test('never produces a state that conflicts with the exclusive decline flag', () => {
    const declined = buildStressFactors([], undefined, true);
    expect(declined?.selected).toEqual([]);
    expect(declined?.declined).toBe(true);
  });
});

describe('normalizeOtherText', () => {
  test('trims, collapses whitespace and caps at 120 characters', () => {
    expect(normalizeOtherText('  a\n\t b  ')).toBe('a b');
    const long = normalizeOtherText(` ${'x'.repeat(500)} `);
    expect(long).toHaveLength(MAX_OTHER_TEXT_LENGTH);
  });

  test('treats null/undefined as empty', () => {
    expect(normalizeOtherText(null)).toBe('');
    expect(normalizeOtherText(undefined)).toBe('');
  });
});

describe('readStressFactors', () => {
  test('reads a snapshot the builder produced', () => {
    const stored = buildStressFactors(['sleep_health'], null, false);
    expect(readStressFactors({ stressFactors: stored })).toEqual(stored);
  });

  test('returns null for absent, legacy and malformed payloads', () => {
    expect(readStressFactors(null)).toBeNull();
    expect(readStressFactors(undefined)).toBeNull();
    expect(readStressFactors({ items: [] })).toBeNull(); // pre-feature session
    expect(readStressFactors({ stressFactors: null })).toBeNull();
    expect(readStressFactors({ stressFactors: 'nope' })).toBeNull();
    expect(readStressFactors({ stressFactors: { selected: 'academics' } })).toBeNull();
    expect(readStressFactors({ stressFactors: { declined: false } })).toBeNull();
  });

  test('treats an empty, non-declined selection as absent data', () => {
    expect(readStressFactors({ stressFactors: { selected: [], declined: false } })).toBeNull();
  });

  test('survives a declined row and non-string ids', () => {
    const snapshot = readStressFactors({
      stressFactors: { selected: [42, 'commute', null], declined: true, otherText: 7 },
    });
    expect(snapshot).toEqual({ selected: ['commute'], declined: true });
  });

  test('normalizes a stored note instead of trusting the raw string', () => {
    const snapshot = readStressFactors({
      stressFactors: { selected: ['other'], declined: false, otherText: `  ${'y'.repeat(300)}  ` },
    });
    expect(snapshot?.otherText).toHaveLength(MAX_OTHER_TEXT_LENGTH);
  });
});

describe('stressFactorLabels / stressFactorDisplay', () => {
  test('maps ids to labels in selection order and drops unknown ids', () => {
    const snapshot = { selected: ['commute', 'from_the_future', 'academics'], declined: false };
    expect(stressFactorLabels(snapshot, LABELS)).toEqual([
      'Commute & Transport',
      'Schoolwork & Academics',
    ]);
  });

  test('returns no labels for a declined or absent snapshot', () => {
    expect(stressFactorLabels({ selected: [], declined: true }, LABELS)).toEqual([]);
    expect(stressFactorLabels(null, LABELS)).toEqual([]);
  });

  test('display is null for legacy sessions so old reports render nothing', () => {
    expect(stressFactorDisplay(null, LABELS, 'Other')).toBeNull();
  });

  test('display renders the declined line instead of chips', () => {
    expect(stressFactorDisplay({ selected: [], declined: true }, LABELS, 'Other')).toEqual({
      chips: [],
      otherText: null,
      declined: true,
    });
  });

  test('display adds an "Other" chip when the note was left blank', () => {
    expect(stressFactorDisplay({ selected: ['other'], declined: false }, LABELS, 'Other')).toEqual({
      chips: ['Other'],
      otherText: null,
      declined: false,
    });
  });

  test('display keeps chips, the note and the decline flag straight', () => {
    expect(
      stressFactorDisplay(
        { selected: ['academics', 'other'], declined: false, otherText: 'rent week' },
        LABELS,
        'Other',
      ),
    ).toEqual({
      chips: ['Schoolwork & Academics', 'Other'],
      otherText: 'rent week',
      declined: false,
    });
  });
});

describe('contract guards', () => {
  test('the eight persisted ids and their order are stable', () => {
    expect([...STRESS_FACTOR_IDS]).toEqual([
      'academics',
      'living_costs',
      'school_work_expenses',
      'workload',
      'time_scheduling',
      'sleep_health',
      'commute',
      'social_support',
    ]);
    expect(OTHER_FACTOR_ID).toBe('other');
    expect(DECLINE_FACTOR_ID).toBe('prefer_not_to_say');
  });

  test('scoring module does not import the factors module (context only)', () => {
    const fs = require('fs');
    const path = require('path');
    const formula = fs.readFileSync(path.join(__dirname, 'stressFormula.ts'), 'utf8');
    expect(formula).not.toMatch(/stressFactors/);
  });
});
