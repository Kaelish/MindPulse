/**
 * C4 — the optional hobbies/interests question in Health Setup (the panel's
 * UX revision: a natural profile question, not a stress-relief questionnaire).
 *
 * Pinned here:
 *
 *  1. SELECTION — a tap adds the interest at the END of the preference order,
 *     the badge shows the pick position, a second tap removes it, and a
 *     re-pick lands at the end again (so "reselect moves to the back").
 *  2. OPTIONAL — the question never blocks Continue, and skipping it saves an
 *     empty preference list, which the result screen reads as "default order".
 *  3. PERSISTENCE — one upsert carries the sanitized ids together with the
 *     untouched mental/physical/lifestyle fields, and a returning patient's
 *     saved order is pre-checked in pick order.
 *  4. COPY — the revised English title/instruction/labels/descriptions render,
 *     and the stored ids remain music/exercise/journal/breathe/pause.
 *
 * Screen rendering is asserted here with react-test-renderer (the same
 * convention as StressAssessmentHubScreen.test.tsx); the sorting itself is
 * pinned in services/stressReliefPreferences.test.ts.
 */
import React from 'react';
import { Pressable } from 'react-native';
import { HealthSetupScreen } from './HealthSetupScreen';
import { supabase } from '../../supabase/client';

// @expo/vector-icons ships untransformed ESM that jest's RN preset refuses to
// load from node_modules; the icons are decorative here.
jest.mock('@expo/vector-icons', () => {
  const StubIcon = () => null;
  return { Ionicons: StubIcon, MaterialCommunityIcons: StubIcon, MaterialIcons: StubIcon };
});

jest.mock('react-native-safe-area-context', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');
  return { SafeAreaView: (props: any) => ReactModule.createElement(View, props, props.children) };
});

jest.mock('../../supabase/client', () => ({
  supabase: { auth: { getUser: jest.fn() }, from: jest.fn() },
}));

const ReactTestRenderer = require('react-test-renderer') as {
  act: (callback: () => void | Promise<void>) => Promise<void>;
  create: (element: React.ReactElement) => Renderer;
};

type TestNode = { props: { onPress?: () => void | Promise<void>; children?: unknown } };
type Renderer = {
  /** Re-fetched on demand: fiber wrappers go stale across re-renders. */
  readonly root: { findAll: (predicate: (node: TestNode) => boolean) => TestNode[] };
  toJSON: () => unknown;
};

/** Gathers every string rendered inside a node (element trees are plain data). */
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

/** The first pressable whose visible text contains `label`. */
const findPressable = (renderer: Renderer, label: string): TestNode =>
  renderer.root
    .findAll((node) => typeof node.props?.onPress === 'function')
    .find((node) => collectText(node.props.children).includes(label)) as TestNode;

const tap = async (renderer: Renderer, label: string): Promise<void> => {
  const node = findPressable(renderer, label);
  if (!node) throw new Error(`No pressable containing "${label}"`);
  await ReactTestRenderer.act(async () => {
    await node.props.onPress?.();
  });
};

/**
 * An option row of the hobbies/interests question: its text begins with the
 * optional pick-order badge followed by the label (anchoring here keeps
 * "Music" from matching some other pressable that merely contains it).
 */
const findOption = (renderer: Renderer, label: string): TestNode => {
  const anchored = new RegExp(`^(?:\\d+\\s+)?${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  const node = renderer.root
    .findAll((candidate) => typeof candidate.props?.onPress === 'function')
    .find((candidate) => anchored.test(collectText(candidate.props.children).trim()));
  if (!node) throw new Error(`No option row for "${label}"`);
  return node;
};

/** The 1-based pick badge of an option row, or null while it is unselected. */
const pickPosition = (renderer: Renderer, label: string): number | null => {
  const match = collectText(findOption(renderer, label).props.children)
    .trim()
    .match(/^(\d+)\s/);
  return match ? Number(match[1]) : null;
};

/* ─────────── Supabase stand-in ─────────── */

const maybeSingle = jest.fn();
const eq = jest.fn(() => ({ maybeSingle }));
const select = jest.fn(() => ({ eq }));
const upsert = jest.fn(async (..._args: any[]) => ({ error: null }));
const from = supabase.from as jest.Mock;
const getUser = supabase.auth.getUser as jest.Mock;

/** A returning patient with a healthy prefill and NO saved preferences. */
const PROFILE_ROW = {
  year_level: '3rd Year',
  program: 'BS Computer Science',
  living_situation: 'With family',
  mental_conditions: ['Anxiety or panic attacks'],
  physical_conditions: ['Chronic pain or illness'],
  lifestyle_habits: ['Heavy academic or work schedule'],
  none_apply: false,
  stress_relief_preferences: [] as string[],
};

beforeEach(() => {
  jest.clearAllMocks();
  from.mockReturnValue({ select, upsert });
  getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
  maybeSingle.mockResolvedValue({ data: { ...PROFILE_ROW }, error: null });
  upsert.mockResolvedValue({ error: null });
});

const renderScreen = async (): Promise<Renderer> => {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <HealthSetupScreen userName="Ana" onContinue={jest.fn()} onBack={jest.fn()} />,
    );
  });
  // Flush the existing-profile prefill (supabase mocks resolve immediately).
  await ReactTestRenderer.act(async () => {});
  return renderer;
};

/** Walks Step 1 → Step 2 (the prefill makes Step 1 valid). */
const openStep2 = async (renderer: Renderer): Promise<void> => {
  await tap(renderer, 'Continue');
};

/** The full text of an option row (pick badge + label + description). */
const rowText = (renderer: Renderer, label: string): string =>
  collectText(findOption(renderer, label).props.children).trim();

/** Taps an option row of the hobbies/interests question. */
const tapOption = async (renderer: Renderer, label: string): Promise<void> => {
  await ReactTestRenderer.act(async () => {
    await findOption(renderer, label).props.onPress?.();
  });
};

describe('hobbies/interests question', () => {
  it('renders the revised localized question, labels and descriptions', async () => {
    const renderer = await renderScreen();
    await openStep2(renderer);

    const text = renderedText(renderer);
    expect(text).toContain('What are some of your hobbies or interests?');
    expect(text).toContain(
      'Select all that apply. Your interests help us personalize some of the suggestions you see in MindPulse.',
    );
    expect(text).toContain('(optional)');
    // The five display labels …
    expect(text).toContain('Music');
    expect(text).toContain('Sports & Physical Activities');
    expect(text).toContain('Writing & Journaling');
    expect(text).toContain('Mindfulness');
    expect(text).toContain('Screen-free Activities');
    // … and their supporting descriptions.
    expect(text).toContain('Listening, singing, or playing instruments.');
    expect(text).toContain('Sports, exercise, dancing, and movement.');
    expect(text).toContain('Creative writing, journaling, and keeping notes.');
    expect(text).toContain('Meditation and other quiet practices.');
    expect(text).toContain('Reading, arts and crafts, gardening, and outdoor activities.');
    // No stress-questionnaire wording anywhere on the step.
    expect(text.toLowerCase()).not.toContain('stress-relief');
    expect(text).not.toContain('want to relax');

    // The options are listed in the order the revised question specifies.
    const positions = [
      text.indexOf('"Music"'),
      text.indexOf('"Sports & Physical Activities"'),
      text.indexOf('"Writing & Journaling"'),
      text.indexOf('"Mindfulness"'),
      text.indexOf('"Screen-free Activities"'),
    ];
    expect(positions.every((value) => value >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('keeps picks in tap order, deselects on a second tap, re-appends on re-pick', async () => {
    const renderer = await renderScreen();
    await openStep2(renderer);

    // Nothing picked yet.
    expect(pickPosition(renderer, 'Music')).toBeNull();
    expect(pickPosition(renderer, 'Writing & Journaling')).toBeNull();

    await tapOption(renderer, 'Music'); // 1st pick
    await tapOption(renderer, 'Writing & Journaling'); // 2nd pick
    expect(pickPosition(renderer, 'Music')).toBe(1);
    expect(pickPosition(renderer, 'Writing & Journaling')).toBe(2);

    await tapOption(renderer, 'Music'); // deselect
    expect(pickPosition(renderer, 'Music')).toBeNull();
    expect(pickPosition(renderer, 'Writing & Journaling')).toBe(1);

    await tapOption(renderer, 'Music'); // reselect → goes to the end
    expect(pickPosition(renderer, 'Writing & Journaling')).toBe(1);
    expect(pickPosition(renderer, 'Music')).toBe(2);
  });

  it('saves the order together with every unrelated profile field', async () => {
    const onContinue = jest.fn();
    let renderer!: Renderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HealthSetupScreen userName="Ana" onContinue={onContinue} onBack={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {});

    await openStep2(renderer);
    await tapOption(renderer, 'Writing & Journaling');
    await tapOption(renderer, 'Music');
    await tapOption(renderer, 'Sports & Physical Activities');
    await tap(renderer, 'Continue'); // → Step 3 review
    await tap(renderer, 'Save & Start Using MindPulse');

    expect(upsert).toHaveBeenCalledTimes(1);
    const [payload, options] = upsert.mock.calls[0];
    expect(options).toEqual({ onConflict: 'id' });
    expect(payload).toEqual(
      expect.objectContaining({
        id: 'user-1',
        stress_relief_preferences: ['journal', 'music', 'exercise'],
        onboarding_complete: true,
        // Pre-existing fields ride along untouched.
        year_level: '3rd Year',
        program: 'BS Computer Science',
        living_situation: 'With family',
        mental_conditions: ['Anxiety or panic attacks'],
        physical_conditions: ['Chronic pain or illness'],
        lifestyle_habits: ['Heavy academic or work schedule'],
        none_apply: false,
      }),
    );
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('can be skipped entirely without blocking onboarding', async () => {
    const onContinue = jest.fn();
    let renderer!: Renderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HealthSetupScreen userName="Ana" onContinue={onContinue} onBack={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {});

    await openStep2(renderer);
    // No hobby/interest picked — only the pre-existing conditions gate Continue.
    await tap(renderer, 'None of the above apply to me');
    await tap(renderer, 'Continue');
    await tap(renderer, 'Save & Start Using MindPulse');

    const [payload] = upsert.mock.calls[0];
    expect(payload.stress_relief_preferences).toEqual([]);
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('pre-checks a returning patient’s saved order in pick order', async () => {
    maybeSingle.mockResolvedValue({
      data: { ...PROFILE_ROW, stress_relief_preferences: ['journal', 'music'] },
      error: null,
    });

    const renderer = await renderScreen();
    await openStep2(renderer);

    expect(pickPosition(renderer, 'Writing & Journaling')).toBe(1);
    expect(pickPosition(renderer, 'Music')).toBe(2);
    expect(pickPosition(renderer, 'Screen-free Activities')).toBeNull();
    expect(rowText(renderer, 'Screen-free Activities')).toContain('Screen-free Activities');
  });
});
