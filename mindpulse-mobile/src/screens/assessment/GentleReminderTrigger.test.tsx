/**
 * A Gentle Reminder — when the pop-up appears on the assessment result screen,
 * and the cases where it must stay away.
 *
 * The trigger is navigation context, not a stored flag: the navigator passes
 * `isFreshResult` only on the transition that finishes a run (reaction →
 * results). So a newly completed High result opens the reminder once, while
 * Moderate/Low bands, an older result reopened from the hub, and every
 * subsequent re-render keep it closed — with no schema change and no extra
 * persistence. Dismissing it changes nothing: the result, its save flow and
 * the Compliance #4/#5 blocks below are untouched.
 */
import React from 'react';
import { Alert, Share, TouchableOpacity } from 'react-native';
import { AssessmentResultScreen } from './AssessmentResultScreen';
import { isDayComplete } from './StressAssessmentHubScreen';
import { saveNewStressSession } from '../../services/dashboard';
import { supabase } from '../../supabase/client';
import { requireUser } from '../../services/session';
import { fuseStressScore } from '../../services/stressFormula';
import { actionableTipsFor, ToolAction } from '../../services/selfCareTips';
import { DEFAULT_LAUNCHER_ORDER } from '../../services/stressReliefPreferences';
import { en } from '../../i18n/en';

// @expo/vector-icons ships untransformed ESM that jest's RN preset refuses to
// load from node_modules; the icons are decorative here.
jest.mock('@expo/vector-icons', () => {
  const StubIcon = () => null;
  return { Ionicons: StubIcon, MaterialCommunityIcons: StubIcon, MaterialIcons: StubIcon };
});

// The layout wrapper and the five tool modals are pure chrome — this file
// pins the reminder's trigger, not the players behind the buttons.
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
jest.mock('../../services/calmAudio', () => ({
  CALM_TRACKS: [{ id: 't1' }, { id: 't2' }, { id: 't3' }, { id: 't4' }, { id: 't5' }],
}));

/**
 * Mutable fixture for the run currently on screen: `mock*` naming lets the
 * hoisted jest.mock factory close over it, and each test picks its own band
 * by changing only `surveyScore` (survey alone → the raw score, unchanged).
 */
let mockAssessmentState: Record<string, unknown> = {};

jest.mock('./StressAssessmentHubScreen', () => ({
  loadAssessmentState: jest.fn(() => Promise.resolve(mockAssessmentState)),
  saveAssessmentState: jest.fn(async (state: unknown) => state),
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
  update: (element: React.ReactElement) => void;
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

const renderedText = (renderer: Renderer): string => JSON.stringify(renderer.toJSON() ?? '');

const press = async (renderer: Renderer, label: string): Promise<void> => {
  const node = renderer.root.findAll(
    (n) => typeof n.props.onPress === 'function' && collectText(n.props.children).includes(label),
  )[0];
  if (!node) throw new Error(`No pressable found for label: ${label}`);
  await ReactTestRenderer.act(async () => {
    await node.props.onPress?.();
  });
};

const copy = en.results.gentleReminder;
const maybeSingle = jest.fn();
const eq = jest.fn(() => ({ maybeSingle }));
const select = jest.fn(() => ({ eq }));
const from = supabase.from as jest.Mock;
const getUser = supabase.auth.getUser as jest.Mock;

let onBack: jest.Mock;
let onBookSession: jest.Mock;

/** Today's run, as the navigator hands it over: survey-only, nothing saved. */
const givenRun = (surveyScore: number) => {
  mockAssessmentState = {
    surveyScore,
    heartRateBpm: null,
    reactionTimeMs: null,
    faceScanData: null,
    completedOn: null,
    surveyAnswersSnapshot: {
      toolId: 'mm-1',
      toolTitle: 'Daily Multi-Modal Check-In',
      // Compliance #5 fixture: the patient's own stress-factor picks ride
      // along in the session snapshot (nothing to do with the reminder).
      stressFactors: { selected: ['academics', 'sleep_health'], declined: false },
    },
  };
};

const renderResults = async ({ fresh = false }: { fresh?: boolean } = {}): Promise<Renderer> => {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <AssessmentResultScreen
        onBack={onBack}
        onBookSession={onBookSession}
        isFreshResult={fresh}
      />,
    );
  });
  // Everything this screen waits on is an immediate microtask (assessment
  // state, today's session, the doctor panel and the preference read), so a
  // bounded flush reaches the fully loaded render — and, on a fresh High run,
  // the pop-up decision that follows it. Never fewer flushes than the load.
  for (let i = 0; i < 10 && !renderedText(renderer).includes(en.results.finalScore); i += 1) {
    await ReactTestRenderer.act(async () => {});
  }
  for (let i = 0; i < 3; i += 1) {
    await ReactTestRenderer.act(async () => {});
  }
  return renderer;
};

beforeEach(() => {
  jest.clearAllMocks();
  from.mockReturnValue({ select });
  (requireUser as jest.Mock).mockResolvedValue({ id: 'user-1' });
  getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
  maybeSingle.mockResolvedValue({ data: { stress_relief_preferences: [] }, error: null });
  (isDayComplete as jest.Mock).mockImplementation(() => false);
  onBack = jest.fn();
  onBookSession = jest.fn();
  givenRun(70);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('A Gentle Reminder — trigger', () => {
  it('opens for a newly completed High result', async () => {
    givenRun(70);
    const renderer = await renderResults({ fresh: true });
    const text = renderedText(renderer);

    expect(text).toContain(copy.title);
    // The result itself is still on screen behind it.
    expect(text).toContain(en.results.bandHigh);
    expect(text).toContain('"70"');
  });

  it('stays closed for a Moderate result', async () => {
    givenRun(50);
    const renderer = await renderResults({ fresh: true });
    const text = renderedText(renderer);

    expect(text).not.toContain(copy.title);
    expect(text).toContain(en.results.bandModerate);
  });

  it('stays closed for a Low result', async () => {
    givenRun(20);
    const renderer = await renderResults({ fresh: true });
    const text = renderedText(renderer);

    expect(text).not.toContain(copy.title);
    expect(text).toContain(en.results.bandLow);
  });

  it('stays closed when an older High result is reopened', async () => {
    givenRun(70);
    const renderer = await renderResults({ fresh: false });
    expect(renderedText(renderer)).not.toContain(copy.title);
    // Same score, same band — only the navigation context differs.
    expect(renderedText(renderer)).toContain(en.results.bandHigh);
  });

  it('does not come back after a re-render once dismissed', async () => {
    givenRun(70);
    const renderer = await renderResults({ fresh: true });
    await press(renderer, copy.actions.later);
    expect(renderedText(renderer)).not.toContain(copy.title);

    // A parent re-render with the very same props must not replay it.
    await ReactTestRenderer.act(async () => {
      renderer.update(
        <AssessmentResultScreen
          onBack={onBack}
          onBookSession={onBookSession}
          isFreshResult
        />,
      );
    });
    expect(renderedText(renderer)).not.toContain(copy.title);
  });

  it('keeps the result usable after dismissal and saves nothing by itself', async () => {
    givenRun(70);
    const renderer = await renderResults({ fresh: true });
    await press(renderer, copy.actions.later);

    const text = renderedText(renderer);
    expect(text).toContain('"70"');
    expect(text).toContain(en.results.bandHigh);
    expect(text).toContain(en.results.saveAction);
    // Dismissing is not a save, a delete or a reset of the assessment.
    expect(saveNewStressSession).not.toHaveBeenCalled();
  });
});

describe('A Gentle Reminder — actions route to existing flows', () => {
  it('opens the booking flow through the existing save-first guard', async () => {
    givenRun(70);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const renderer = await renderResults({ fresh: true });

    await press(renderer, copy.actions.consult.label);

    // The reminder put itself away and the untouched save-first prompt from
    // requestBookSession() decides how to reach the Clinics tab.
    expect(renderedText(renderer)).not.toContain(copy.title);
    expect(alert).toHaveBeenCalledWith(
      en.results.saveFirstTitle,
      en.results.saveFirstBody,
      expect.any(Array),
    );
    expect(onBookSession).not.toHaveBeenCalled();

    const buttons = (alert.mock.calls[0][2] ?? []) as { text: string; onPress?: () => void }[];
    const leave = buttons.find((b) => b.text === en.results.leaveWithoutSaving);
    expect(leave).toBeDefined();
    await ReactTestRenderer.act(async () => {
      leave?.onPress?.();
    });

    expect(onBookSession).toHaveBeenCalledTimes(1);
    // The result screen is still mounted until the tab actually switches.
    expect(renderedText(renderer)).toContain('"70"');
  });

  it('goes straight to the booking flow when today is already saved', async () => {
    givenRun(70);
    (isDayComplete as jest.Mock).mockImplementation(() => true);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const renderer = await renderResults({ fresh: true });

    await press(renderer, copy.actions.consult.label);

    expect(alert).not.toHaveBeenCalled();
    expect(onBookSession).toHaveBeenCalledTimes(1);
    expect(renderedText(renderer)).toContain('"70"');
  });

  it('opens the suggested-message sheet and returns to the result on close', async () => {
    givenRun(70);
    const renderer = await renderResults({ fresh: true });

    await press(renderer, copy.actions.trust.label);
    let text = renderedText(renderer);
    expect(text).toContain(copy.messageSheet.title);
    expect(text).toContain(copy.messageSheet.suggested);
    expect(text).not.toContain(copy.title); // reminder stepped aside for the sheet
    expect(text).toContain('"70"'); // the result is still underneath

    await press(renderer, copy.messageSheet.close);
    text = renderedText(renderer);
    expect(text).not.toContain(copy.messageSheet.title);
    expect(text).not.toContain(copy.title); // no reopening behind the sheet
    expect(text).toContain('"70"');
    expect(text).toContain(en.results.bandHigh);
  });

  it('shares the suggested message without sending anything itself', async () => {
    givenRun(70);
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.dismissedAction, activityType: '' });
    const renderer = await renderResults({ fresh: true });

    await press(renderer, copy.actions.trust.label);
    await press(renderer, copy.messageSheet.share);

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({ message: copy.messageSheet.suggested });
    // Still on the sheet: nothing was sent, and the result stays reachable.
    expect(renderedText(renderer)).toContain(copy.messageSheet.suggested);
    expect(renderedText(renderer)).toContain('"70"');
  });
});

describe('A Gentle Reminder — existing compliances stay intact', () => {
  /** The Bridge-to-Support cards in the order they render (Compliance #4). */
  const renderedToolOrder = (renderer: Renderer): string[] =>
    renderer.root
      .findAllByType(TouchableOpacity)
      .filter((node) => (node.props.style as { width?: string } | undefined)?.width === '47%')
      .map((node) => {
        const text = collectText(node.props.children);
        const labels: Record<string, string> = {
          breathe: en.results.tools.breathe.label,
          music: en.results.tools.music.label,
          exercise: en.results.tools.exercise.label,
          journal: en.results.tools.journal.label,
          pause: en.results.tools.pause.label,
        };
        return Object.keys(labels).find((action) => text.includes(labels[action])) ?? `unknown:${text}`;
      });

  it('still shows the score, C5 factors and the default launcher order', async () => {
    givenRun(70);
    const renderer = await renderResults({ fresh: true });

    const text = renderedText(renderer);
    // Compliance #5 — self-reported stress factors still render.
    expect(text).toContain(en.results.stressFactors.title);
    expect(text).toContain(en.survey.factors.options.academics);
    expect(text).toContain(en.survey.factors.options.sleep_health);
    // Compliance #2/#1 — the fusion card and its weights are untouched.
    expect(text).toContain(en.results.fusionTitle);
    expect(Math.round(fuseStressScore(70, null, null, null, null) ?? 0)).toBe(70);
    // Compliance #4 — default Bridge-to-Support order, unchanged.
    const expected = DEFAULT_LAUNCHER_ORDER.filter((action: ToolAction) =>
      actionableTipsFor('high').some((tip) => tip.action === action),
    );
    expect(renderedToolOrder(renderer)).toEqual(expected);
    expect(expected).toHaveLength(5);

    // …and all of it is visible while the reminder is up.
    expect(text).toContain(copy.title);
  });

  it('never re-opens after the result has been saved and revisited', async () => {
    givenRun(70);
    (isDayComplete as jest.Mock).mockImplementation(() => true);
    const renderer = await renderResults({ fresh: false });

    expect(renderedText(renderer)).not.toContain(copy.title);
    expect(renderedText(renderer)).toContain(en.results.saveSavedToday);
    expect(saveNewStressSession).not.toHaveBeenCalled();
  });
});
