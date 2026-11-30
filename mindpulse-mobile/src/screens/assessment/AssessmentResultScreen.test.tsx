/**
 * C4 — the Bridge to Support launcher on the result screen.
 *
 * The tip bank still decides WHICH cards exist (unchanged band logic); the
 * patient's saved profiles.stress_relief_preferences only decides their
 * ORDER. Pinned here against the real screen render:
 *
 *  1. no preferences (existing accounts, empty column, unreadable value) →
 *     the historical default order, byte for byte;
 *  2. preferences → those cards first, in pick order, everything else after
 *     them in the default relative order — same card set, never a duplicate,
 *     never a lost or invented card;
 *  3. retrieval failure → default order, and the result itself still renders
 *     (fusion score + Compliance #5 self-reported factors stay intact).
 *
 * The Supabase read runs for real here (client/session mocked), so the
 * "loaded before the order is decided" path is covered end to end.
 */
import React from 'react';
import { TouchableOpacity } from 'react-native';
import { AssessmentResultScreen } from './AssessmentResultScreen';
import { supabase } from '../../supabase/client';
import { requireUser } from '../../services/session';
import { actionableTipsFor } from '../../services/selfCareTips';
import { fuseStressScore } from '../../services/stressFormula';
import { DEFAULT_LAUNCHER_ORDER, orderLauncherActions } from '../../services/stressReliefPreferences';
import { en } from '../../i18n/en';

// @expo/vector-icons ships untransformed ESM that jest's RN preset refuses to
// load from node_modules; the icons are decorative here.
jest.mock('@expo/vector-icons', () => {
  const StubIcon = () => null;
  return { Ionicons: StubIcon, MaterialCommunityIcons: StubIcon, MaterialIcons: StubIcon };
});

// The layout wrapper and the five tool modals are pure chrome: this test pins
// the card ORDER on the screen itself, not the players behind the buttons.
jest.mock('../../components/StressAnalysisLayout', () => {
  const ReactModule = require('react');
  return {
    StressAnalysisLayout: ({ children }: any) =>
      ReactModule.createElement(ReactModule.Fragment, null, children),
  };
});
jest.mock('../../components/BoxBreathingModal', () => ({ BoxBreathingModal: () => null }));
jest.mock('../../components/CalmMusicModal', () => ({ CalmMusicModal: () => null }));
jest.mock('../../components/GuidedExerciseModal', () => ({ GuidedExerciseModal: () => null }));
jest.mock('../../components/JournalModal', () => ({ JournalModal: () => null }));
jest.mock('../../components/PauseTimerModal', () => ({ PauseTimerModal: () => null }));

// The calm-music library `require()`s .mp3 files, which jest cannot parse;
// the track list is only used for its length in the card's meta line.
jest.mock('../../services/calmAudio', () => ({
  CALM_TRACKS: [{ id: 't1' }, { id: 't2' }, { id: 't3' }, { id: 't4' }, { id: 't5' }],
}));

// Assessment-state plumbing: a completed survey with no other indicator, so
// the fusion is the survey alone (unchanged Compliance #1/#2 maths).
jest.mock('./StressAssessmentHubScreen', () => ({
  loadAssessmentState: jest.fn(() =>
    Promise.resolve({
      surveyScore: 70,
      heartRateBpm: null,
      reactionTimeMs: null,
      faceScanData: null,
      // Compliance #5 fixture: the patient's own stress-factor picks ride
      // along in the session snapshot (nothing to do with preferences).
      surveyAnswersSnapshot: {
        toolId: 'mm-1',
        toolTitle: 'Daily Multi-Modal Check-In',
        stressFactors: { selected: ['academics', 'sleep_health'], declined: false },
      },
      completedOn: null,
    }),
  ),  saveAssessmentState: jest.fn(async (state: unknown) => state),
  markDayComplete: jest.fn((state: unknown) => state),
  isDayComplete: jest.fn(() => false),
  todayKey: jest.fn(() => '2026-12-01'),
}));

jest.mock('../../services/dashboard', () => ({
  saveNewStressSession: jest.fn(async () => undefined),
  fetchTodayStressSession: jest.fn(() => Promise.resolve(null)),
}));

jest.mock('../../services/appointments', () => ({
  fetchDoctorPanel: jest.fn(() => Promise.resolve([])),
}));

// Real client/session wiring is replaced so the preferences read is
// deterministic; stressReliefPreferences itself runs for real.
jest.mock('../../supabase/client', () => ({
  supabase: { from: jest.fn(), auth: { getUser: jest.fn() } },
}));
jest.mock('../../services/session', () => ({ requireUser: jest.fn() }));

const ReactTestRenderer = require('react-test-renderer') as {
  act: (callback: () => void | Promise<void>) => Promise<void>;
  create: (element: React.ReactElement) => Renderer;
};

type TestNode = { props: { onPress?: () => void | Promise<void>; children?: unknown; style?: unknown } };
type Renderer = {
  readonly root: {
    findAll: (predicate: (node: TestNode) => boolean) => TestNode[];
    findAllByType: (type: unknown) => TestNode[];
  };
  toJSON: () => unknown;
};

const collectText = (value: unknown): string => {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(collectText).join(' ');
  if (typeof value === 'object') {
    return collectText((value as { props?: { children?: unknown } }).props?.children);
  }
  return '';
};

/** Launcher button labels (English dictionary — the test runs in the default locale). */
const TOOL_LABEL: Record<string, string> = {
  breathe: en.results.tools.breathe.label,
  music: en.results.tools.music.label,
  exercise: en.results.tools.exercise.label,
  journal: en.results.tools.journal.label,
  pause: en.results.tools.pause.label,
};

/**
 * The tool cards in the order they render. Launcher buttons are the only
 * pressables in the screen using the 47% half-width card style.
 */
const renderedToolOrder = (renderer: Renderer): string[] =>
  renderer.root
    .findAllByType(TouchableOpacity)
    .filter((node) => (node.props.style as { width?: string } | undefined)?.width === '47%')
    .map((node) => {
      const text = collectText(node.props.children);
      return Object.keys(TOOL_LABEL).find((action) => text.includes(TOOL_LABEL[action])) ?? `unknown:${text}`;
    });

const renderedText = (renderer: Renderer): string => JSON.stringify(renderer.toJSON() ?? '');

/** What the screen must show for a survey-only score of 70 (high band). */
const expectedDefaultOrder = (): string[] => {
  const finalScore = Math.round(fuseStressScore(70, null, null, null, null) ?? 0);
  const band = finalScore > 60 ? 'high' : finalScore > 35 ? 'moderate' : 'low';
  return DEFAULT_LAUNCHER_ORDER.filter((action) =>
    actionableTipsFor(band).some((tip) => tip.action === action),
  );
};

const maybeSingle = jest.fn();
const eq = jest.fn(() => ({ maybeSingle }));
const select = jest.fn(() => ({ eq }));
const from = supabase.from as jest.Mock;
const getUser = supabase.auth.getUser as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  from.mockReturnValue({ select });
  (requireUser as jest.Mock).mockResolvedValue({ id: 'user-1' });
  getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
  maybeSingle.mockResolvedValue({ data: { stress_relief_preferences: [] }, error: null });
});

const renderResults = async (profileRow: { data?: unknown; error?: unknown } = {}): Promise<Renderer> => {
  maybeSingle.mockResolvedValue({
    data: { stress_relief_preferences: [] },
    error: null,
    ...profileRow,
  });

  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AssessmentResultScreen onBack={() => {}} />);
  });
  // Flush assessment state + the one preferences read that gates the order.
  await ReactTestRenderer.act(async () => {});
  await ReactTestRenderer.act(async () => {});
  return renderer;
};

describe('Bridge to Support card order', () => {
  it('keeps the original default order for a profile without preferences', async () => {
    const renderer = await renderResults();

    const order = renderedToolOrder(renderer);
    expect(order).toEqual(expectedDefaultOrder());
    // All five cards remain available for this band.
    expect(order).toHaveLength(5);
    expect(order).toEqual([...DEFAULT_LAUNCHER_ORDER]);
    expect(select).toHaveBeenCalledTimes(1); // one read, not one per card
  });

  it('hoists saved preferences in pick order, keeping the rest default-ordered', async () => {
    const renderer = await renderResults({
      data: { stress_relief_preferences: ['music', 'journal'] },
    });

    const defaultOrder = expectedDefaultOrder();
    expect(renderedToolOrder(renderer)).toEqual(
      orderLauncherActions(defaultOrder, ['music', 'journal']),
    );
    expect(renderedToolOrder(renderer)).toEqual([
      'music',
      'journal',
      'breathe',
      'exercise',
      'pause',
    ]);
  });

  it('supports a single preference (the panel example)', async () => {
    const renderer = await renderResults({ data: { stress_relief_preferences: ['music'] } });

    expect(renderedToolOrder(renderer)).toEqual([
      'music',
      'breathe',
      'exercise',
      'journal',
      'pause',
    ]);
  });

  it('never duplicates or drops cards when everything is preferred', async () => {
    const renderer = await renderResults({
      data: { stress_relief_preferences: ['pause', 'exercise', 'journal', 'music', 'breathe'] },
    });

    const order = renderedToolOrder(renderer);
    expect(order).toHaveLength(DEFAULT_LAUNCHER_ORDER.length);
    expect([...order].sort()).toEqual([...DEFAULT_LAUNCHER_ORDER].sort());
  });

  it('falls back to the default order for missing, null or invalid values', async () => {
    const noColumn = await renderResults({ data: null, error: null });
    expect(renderedToolOrder(noColumn)).toEqual(expectedDefaultOrder());

    const malformed = await renderResults({
      data: { stress_relief_preferences: ['bogus', null, 7, 'music'] },
    });
    // Junk is ignored; the one valid id still applies.
    expect(renderedToolOrder(malformed)).toEqual(['music', 'breathe', 'exercise', 'journal', 'pause']);

    const failed = await renderResults({
      data: null,
      error: { message: 'column profiles.stress_relief_preferences does not exist' },
    });
    expect(renderedToolOrder(failed)).toEqual(expectedDefaultOrder());
  });

  it('still renders the assessment result itself (fusion score + C5 factors)', async () => {
    const renderer = await renderResults({
      data: { stress_relief_preferences: ['music'] },
    });

    const text = renderedText(renderer);
    // Unchanged fusion maths: survey alone → the raw score, High band.
    expect(text).toContain('"70"');
    expect(text).toContain(en.results.bandHigh);
    // Compliance #5 — self-reported stress factors still render from the
    // session snapshot and are unaffected by any preference.
    expect(text).toContain(en.results.stressFactors.title);
    expect(text).toContain(en.survey.factors.options.academics);
    expect(text).toContain(en.survey.factors.options.sleep_health);
  });
});
