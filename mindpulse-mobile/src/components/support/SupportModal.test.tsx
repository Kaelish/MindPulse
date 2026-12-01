/**
 * "More Ways to Find Support" — the sheet's own behaviour.
 *
 *  - the hub lists exactly the four features and nothing else;
 *  - every sub-view is reachable and returns to the hub via Back; the sheet
 *    closes without leaving anything behind;
 *  - consultation prep routes to the caller's booking flow (never books
 *    itself) and states that its notes are neither saved nor uploaded;
 *  - the directory renders verified facts, opens links only on a tap, and
 *    keeps the emergency group separate with the "not an emergency" note;
 *  - the private reflection is temporary: typed text is copied only on an
 *    explicit press and cleared on demand — no persistence, no auto-share;
 *  - the MindPlant card hands straight back to the caller (the existing
 *    screen owns the data).
 */
import React, { useState } from 'react';
import { Clipboard, Linking, Share } from 'react-native';
import { SupportModal } from './SupportModal';
import { en } from '../../i18n/en';

// @expo/vector-icons ships untransformed ESM that jest's RN preset refuses to
// load from node_modules; the icons are decorative here.
jest.mock('@expo/vector-icons', () => {
  const StubIcon = () => null;
  return { Ionicons: StubIcon, MaterialCommunityIcons: StubIcon, MaterialIcons: StubIcon };
});

const ReactTestRenderer = require('react-test-renderer') as {
  act: (callback: () => void | Promise<void>) => Promise<void>;
  create: (element: React.ReactElement) => Renderer;
};

type TestNode = {
  props: {
    onPress?: () => void | Promise<void>;
    onChangeText?: (text: string) => void;
    children?: unknown;
    accessibilityLabel?: string;
    value?: string;
  };
};
type Renderer = {
  readonly root: { findAll: (predicate: (node: TestNode) => boolean) => TestNode[] };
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

const renderedText = (renderer: Renderer): string => JSON.stringify(renderer.toJSON() ?? '');

/** Presses the shallowest pressable whose own text contains `label`. */
const press = async (renderer: Renderer, label: string): Promise<void> => {
  const node = renderer.root.findAll(
    (n) => typeof n.props.onPress === 'function' && collectText(n.props.children).includes(label),
  )[0];
  if (!node) throw new Error(`No pressable found for label: ${label}`);
  await ReactTestRenderer.act(async () => {
    await node.props.onPress?.();
  });
};

/**
 * Presses an icon-only control (header Back/Close carry their label as an
 * accessibility label, not as child text).
 */
const pressByA11y = async (renderer: Renderer, label: string): Promise<void> => {
  const node = renderer.root.findAll(
    (n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === label,
  )[0];
  if (!node) throw new Error(`No pressable found for accessibility label: ${label}`);
  await ReactTestRenderer.act(async () => {
    await node.props.onPress?.();
  });
};

/** Types into the field whose accessibility label matches the prompt. */
const typeInto = async (renderer: Renderer, prompt: string, text: string): Promise<void> => {
  const node = renderer.root.findAll(
    (n) =>
      typeof n.props.onChangeText === 'function' && n.props.accessibilityLabel === prompt,
  )[0];
  if (!node) throw new Error(`No input found for prompt: ${prompt}`);
  await ReactTestRenderer.act(async () => {
    node.props.onChangeText?.(text);
  });
};

const copy = en.results.gentleReminder.support;

const Harness: React.FC<{
  onClose: jest.Mock;
  onBookConsultation: jest.Mock;
  onOpenPlantProgress: jest.Mock;
}> = ({ onClose, onBookConsultation, onOpenPlantProgress }) => {
  const [open, setOpen] = useState(true);
  return (
    <SupportModal
      visible={open}
      onClose={() => {
        setOpen(false);
        onClose();
      }}
      onBookConsultation={onBookConsultation}
      onOpenPlantProgress={onOpenPlantProgress}
    />
  );
};

let onClose: jest.Mock;
let onBookConsultation: jest.Mock;
let onOpenPlantProgress: jest.Mock;

const mount = async (): Promise<Renderer> => {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <Harness
        onClose={onClose}
        onBookConsultation={onBookConsultation}
        onOpenPlantProgress={onOpenPlantProgress}
      />,
    );
  });
  return renderer;
};

beforeEach(() => {
  jest.clearAllMocks();
  onClose = jest.fn();
  onBookConsultation = jest.fn();
  onOpenPlantProgress = jest.fn();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('More ways to find support — hub', () => {
  it('lists exactly the four features', async () => {
    const renderer = await mount();
    const text = renderedText(renderer);

    expect(text).toContain(copy.title);
    expect(text).toContain(copy.intro);
    expect(text).toContain(copy.cards.prep.label);
    expect(text).toContain(copy.cards.prep.sub);
    expect(text).toContain(copy.cards.directory.label);
    expect(text).toContain(copy.cards.directory.sub);
    expect(text).toContain(copy.cards.reflection.label);
    expect(text).toContain(copy.cards.reflection.sub);
    expect(text).toContain(copy.cards.plant.label);
    expect(text).toContain(copy.cards.plant.sub);
    // Nothing from a sub-view leaks onto the hub.
    expect(text).not.toContain(copy.prep.prompts[0]);
    expect(text).not.toContain(copy.directory.notEmergency);
    expect(text).not.toContain(copy.reflection.temporary);
  });

  it('closes without taking any action', async () => {
    const renderer = await mount();
    // The backdrop tap — same route as the header's Close button.
    await pressByA11y(renderer, copy.close);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onBookConsultation).not.toHaveBeenCalled();
    expect(onOpenPlantProgress).not.toHaveBeenCalled();
    expect(renderedText(renderer)).not.toContain(copy.title);
  });

  it('hands the MindPlant card back to the existing screen untouched', async () => {
    const renderer = await mount();
    await press(renderer, copy.cards.plant.label);

    // Navigation (and its save-first guard) belongs to the owning screen;
    // this sheet never touches MindPlant's streak or tracker data.
    expect(onOpenPlantProgress).toHaveBeenCalledTimes(1);
    expect(onBookConsultation).not.toHaveBeenCalled();
    expect(renderedText(renderer)).toContain(copy.title); // still on the hub
  });
});

describe('Prepare for a Consultation', () => {
  const openPrep = async (renderer: Renderer): Promise<void> => {
    await press(renderer, copy.cards.prep.label);
  };

  it('shows the four prompts and the local-only privacy note', async () => {
    const renderer = await mount();
    await openPrep(renderer);
    const text = renderedText(renderer);

    for (const prompt of copy.prep.prompts) {
      expect(text).toContain(prompt);
    }
    expect(text).toContain(copy.prep.notesTitle);
    expect(text).toContain(copy.prep.empty);
    expect(text).toContain(copy.prep.privacy);
    expect(text).toContain(copy.prep.book);
  });

  it('never books by itself — it routes through the caller', async () => {
    const renderer = await mount();
    await openPrep(renderer);
    await press(renderer, copy.prep.book);

    expect(onBookConsultation).toHaveBeenCalledTimes(1);
  });

  it('builds the summary from what was written, copies it only on request, and clears it', async () => {
    const setString = jest.spyOn(Clipboard, 'setString').mockImplementation(() => undefined);
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.dismissedAction, activityType: '' });
    const renderer = await mount();
    await openPrep(renderer);

    // Opening the view shares nothing.
    expect(share).not.toHaveBeenCalled();

    await typeInto(renderer, copy.prep.prompts[0], 'I want to talk about sleeping badly.');
    await press(renderer, copy.prep.copy);

    expect(setString).toHaveBeenCalledTimes(1);
    expect(setString.mock.calls[0][0]).toContain(
      'I want to talk about sleeping badly.',
    );
    expect(setString.mock.calls[0][0]).toContain(copy.prep.prompts[0]);
    expect(renderedText(renderer)).toContain(copy.prep.copied);
    // Copying is not sharing and not booking.
    expect(share).not.toHaveBeenCalled();
    expect(onBookConsultation).not.toHaveBeenCalled();

    await press(renderer, copy.prep.clear);
    expect(renderedText(renderer)).toContain(copy.prep.empty);
    expect(setString).toHaveBeenCalledTimes(1); // clear does not re-copy
  });

  it('returns to the hub with the Back button', async () => {
    const renderer = await mount();
    await openPrep(renderer);
    await pressByA11y(renderer, copy.back);

    const text = renderedText(renderer);
    expect(text).toContain(copy.title);
    expect(text).toContain(copy.cards.directory.label);
    expect(text).not.toContain(copy.prep.prompts[0]);
  });
});

describe('Know Your Support Options', () => {
  const openDirectory = async (renderer: Renderer): Promise<void> => {
    await press(renderer, copy.cards.directory.label);
  };

  it('shows the verified resources, their sources and the emergency split', async () => {
    const renderer = await mount();
    await openDirectory(renderer);
    const text = renderedText(renderer);

    expect(text).toContain(copy.directory.notEmergency);
    expect(text).toContain(copy.directory.intro);
    for (const section of Object.values(copy.directory.sections)) {
      expect(text).toContain(section.label);
    }
    // Verified facts + provenance straight from services/supportResources.
    expect(text).toContain('National Center for Mental Health (NCMH) Crisis Hotline');
    expect(text).toContain('1553');
    expect(text).toContain('2026-12-01');
    expect(text).toContain('ncmh.gov.ph');
    // The emergency group sits apart from the rest.
    expect(text).toContain(copy.directory.sections.emergency.label);
    expect(text).toContain('911');
  });

  it('dials only when the patient taps a number', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const renderer = await mount();
    await openDirectory(renderer);

    // Nothing was dialed just by opening the directory.
    expect(openURL).not.toHaveBeenCalled();

    await press(renderer, '1553');
    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith('tel:1553');
  });

  it('sends the MindPulse entry back to the existing booking flow', async () => {
    const renderer = await mount();
    await openDirectory(renderer);
    await press(renderer, copy.directory.openApp);

    expect(onBookConsultation).toHaveBeenCalledTimes(1);
  });
});

describe('What I Wish Someone Understood', () => {
  const openReflection = async (renderer: Renderer): Promise<void> => {
    await press(renderer, copy.cards.reflection.label);
  };

  it('states up front that the writing is temporary', async () => {
    const renderer = await mount();
    await openReflection(renderer);
    const text = renderedText(renderer);

    expect(text).toContain(copy.reflection.temporary);
    expect(text).toContain(copy.reflection.intro);
    for (const prompt of copy.reflection.prompts) {
      expect(text).toContain(prompt);
    }
    expect(text).toContain(copy.reflection.empty);
  });

  it('copies only on an explicit press and clears on demand — never shares alone', async () => {
    const setString = jest.spyOn(Clipboard, 'setString').mockImplementation(() => undefined);
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.dismissedAction, activityType: '' });
    const renderer = await mount();
    await openReflection(renderer);

    await typeInto(renderer, copy.reflection.prompts[1], 'How tired I have been.');
    expect(share).not.toHaveBeenCalled();

    await press(renderer, copy.reflection.copy);
    expect(setString).toHaveBeenCalledTimes(1);
    expect(setString.mock.calls[0][0]).toContain('How tired I have been.');
    expect(renderedText(renderer)).toContain(copy.reflection.copied);
    expect(share).not.toHaveBeenCalled();

    await press(renderer, copy.reflection.clear);
    expect(renderedText(renderer)).toContain(copy.reflection.empty);
  });
});
