/**
 * Web mirror contract for the self-reported stress factors (C2/C5).
 *
 * The admin detail grid and the doctor's student-case panel both render
 * through these helpers, so a legacy row (survey_answers = null), a session
 * saved before Part 3 existed, or malformed jsonb must all degrade to "—"
 * instead of crashing a report.
 */
import {
  formatStressFactors,
  readStressFactors,
  STRESS_FACTOR_LABELS,
} from './stressFactors';

describe('readStressFactors', () => {
  test('maps ids to English labels in selection order', () => {
    expect(readStressFactors({ stressFactors: { selected: ['commute', 'academics'], declined: false } })).toEqual({
      labels: ['Commute & Transport', 'Schoolwork & Academics'],
      otherText: null,
      declined: false,
    });
  });

  test('returns null for absent, legacy and malformed payloads', () => {
    expect(readStressFactors(null)).toBeNull();
    expect(readStressFactors(undefined)).toBeNull();
    expect(readStressFactors({ items: [] })).toBeNull(); // pre-feature session
    expect(readStressFactors({ stressFactors: null })).toBeNull();
    expect(readStressFactors({ stressFactors: 'broken' })).toBeNull();
    expect(readStressFactors({ stressFactors: { declined: false } })).toBeNull();
    expect(readStressFactors({ stressFactors: { selected: [], declined: false } })).toBeNull();
  });

  test('keeps a declined row and drops non-string ids', () => {
    expect(
      readStressFactors({ stressFactors: { selected: [null, 3, 'social_support'], declined: true } }),
    ).toEqual({ labels: ['Social Life & Support'], otherText: null, declined: true });
  });

  test('drops ids this build does not know instead of printing them raw', () => {
    expect(readStressFactors({ stressFactors: { selected: ['academics', 'romance'], declined: false } })).toEqual({
      labels: ['Schoolwork & Academics'],
      otherText: null,
      declined: false,
    });
  });

  test('normalizes and caps the stored note', () => {
    const view = readStressFactors({
      stressFactors: { selected: ['other'], declined: false, otherText: `  rent   ${'x'.repeat(300)} ` },
    });
    expect(view?.otherText?.startsWith('rent x')).toBe(true);
    expect(view?.otherText!.length).toBeLessThanOrEqual(120);
  });
});

describe('formatStressFactors', () => {
  test('renders an em-dash when there is nothing to show', () => {
    expect(formatStressFactors(null)).toBe('—');
  });

  test('renders the explicit decline answer', () => {
    expect(formatStressFactors({ labels: [], otherText: null, declined: true })).toBe('Prefer not to say');
  });

  test('joins labels and folds the note into the Other entry', () => {
    expect(
      formatStressFactors({
        labels: ['Schoolwork & Academics', 'Other'],
        otherText: 'rent week',
        declined: false,
      }),
    ).toBe('Schoolwork & Academics, Other: rent week');
  });

  test('renders "Other" plainly when no note was typed', () => {
    expect(formatStressFactors({ labels: ['Other'], otherText: null, declined: false })).toBe('Other');
  });
});

describe('label map', () => {
  test('covers the eight categories plus the catch-all', () => {
    expect(Object.keys(STRESS_FACTOR_LABELS)).toEqual([
      'academics',
      'living_costs',
      'school_work_expenses',
      'workload',
      'time_scheduling',
      'sleep_health',
      'commute',
      'social_support',
      'other',
    ]);
  });

  test('labels match the mobile English dictionary (kept in sync)', () => {
    // The mobile i18n file lives in a sibling package, so its strings are
    // pinned here rather than imported (CRA only transforms src/).
    expect(STRESS_FACTOR_LABELS.academics).toBe('Schoolwork & Academics');
    expect(STRESS_FACTOR_LABELS.living_costs).toBe('Everyday Living Costs');
    expect(STRESS_FACTOR_LABELS.school_work_expenses).toBe('School & Work Expenses');
    expect(STRESS_FACTOR_LABELS.workload).toBe('Workload & Job Demands');
    expect(STRESS_FACTOR_LABELS.time_scheduling).toBe('Time & Scheduling');
    expect(STRESS_FACTOR_LABELS.sleep_health).toBe('Sleep & Personal Health');
    expect(STRESS_FACTOR_LABELS.commute).toBe('Commute & Transport');
    expect(STRESS_FACTOR_LABELS.social_support).toBe('Social Life & Support');
    expect(STRESS_FACTOR_LABELS.other).toBe('Other');
  });
});
