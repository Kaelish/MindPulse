/**
 * A Gentle Reminder — the navigator half of the trigger.
 *
 * The pop-up must open only for a *newly completed* run, so the flag lives in
 * navigation context: `handleReactionComplete` (the transition that finishes
 * today's assessment) sets it, and every other entrance to the results screen
 * — the hub's "View Results", a saved result revisited later — clears it.
 * Asserted here against the real navigator with stubbed child screens.
 */
import React from 'react';
import { AssessmentNavigator } from './AssessmentNavigator';

// Child screens are stubs that record the props the navigator hands them.
let mockHubProps: { onNavigate: (screen: string, tool?: unknown) => void } | null = null;
let mockReactionProps: { onComplete: (result: { average: number }) => Promise<void> } | null = null;
let mockResultProps: { isFreshResult?: boolean; onBack: () => void } | null = null;

jest.mock('./StressAssessmentHubScreen', () => ({
  StressAssessmentHubScreen: (props: any) => {
    mockHubProps = props;
    return null;
  },
  loadAssessmentState: jest.fn(async () => ({})),
  saveAssessmentState: jest.fn(async (state: unknown) => state),
  markDayComplete: jest.fn((state: unknown) => state),
  isDayComplete: jest.fn(() => false),
  todayKey: jest.fn(() => '2026-12-01'),
}));

jest.mock('../survey/StressSurveyScreen', () => ({ StressSurveyScreen: () => null }));
jest.mock('./ToolSurveyScreen', () => ({ ToolSurveyScreen: () => null }));
jest.mock('../facescan/FaceScanNavigator', () => ({ FaceScanNavigator: () => null }));
jest.mock('../heartrate/HeartRateNavigator', () => ({ HeartRateNavigator: () => null }));
jest.mock('../reaction/ReactionGameScreen', () => ({
  ReactionGameScreen: (props: any) => {
    mockReactionProps = props;
    return null;
  },
}));
jest.mock('./AssessmentResultScreen', () => ({
  AssessmentResultScreen: (props: any) => {
    mockResultProps = props;
    return null;
  },
}));

const ReactTestRenderer = require('react-test-renderer') as {
  act: (callback: () => void | Promise<void>) => Promise<void>;
  create: (element: React.ReactElement) => { unmount: () => void };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockHubProps = null;
  mockReactionProps = null;
  mockResultProps = null;
});

const mountNavigator = async (): Promise<{ unmount: () => void }> => {
  let navigator!: { unmount: () => void };
  await ReactTestRenderer.act(async () => {
    navigator = ReactTestRenderer.create(<AssessmentNavigator />);
  });
  return navigator;
};

describe('A Gentle Reminder — navigation context', () => {
  it('marks the results screen fresh only when a run just finished', async () => {
    await mountNavigator();

    // Walk today's run: hub → reaction game → results.
    await ReactTestRenderer.act(async () => {
      mockHubProps!.onNavigate('ReactionGame');
    });
    await ReactTestRenderer.act(async () => {
      await mockReactionProps!.onComplete({ average: 812 });
    });
    expect(mockResultProps?.isFreshResult).toBe(true);

    // Back to the hub, then reopen the very same saved result.
    await ReactTestRenderer.act(async () => {
      mockResultProps!.onBack();
    });
    await ReactTestRenderer.act(async () => {
      mockHubProps!.onNavigate('Results');
    });
    // Same score, same screen — but not a newly completed assessment.
    expect(mockResultProps?.isFreshResult).toBe(false);
  });

  it('never marks a result reopened from the hub as fresh', async () => {
    await mountNavigator();

    await ReactTestRenderer.act(async () => {
      mockHubProps!.onNavigate('Results');
    });
    expect(mockResultProps?.isFreshResult).toBe(false);
  });

  it('drops the flag when the tab is left, so nothing replays later', async () => {
    const navigator = await mountNavigator();

    await ReactTestRenderer.act(async () => {
      mockHubProps!.onNavigate('ReactionGame');
    });
    await ReactTestRenderer.act(async () => {
      await mockReactionProps!.onComplete({ average: 640 });
    });
    expect(mockResultProps?.isFreshResult).toBe(true);

    // App.tsx unmounts this navigator whenever the patient changes tabs.
    await ReactTestRenderer.act(async () => {
      navigator.unmount();
    });
    mockResultProps = null;

    const secondVisit = await mountNavigator();
    await ReactTestRenderer.act(async () => {
      mockHubProps!.onNavigate('Results');
    });
    expect(mockResultProps?.isFreshResult).toBe(false);
    await ReactTestRenderer.act(async () => {
      secondVisit.unmount();
    });
  });
});
