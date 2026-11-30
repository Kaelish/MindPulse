/**
 * A Gentle Reminder — the pop-up's own behaviour (the panel's copy, its three
 * actions, and the safety rules the copy has to obey).
 *
 *  - it renders only while it is up, and "Maybe later" dismisses it without
 *    doing anything else;
 *  - "Explore doctor consultations" only hands back to the caller — the
 *    existing booking flow lives in the screen that owns it, never here;
 *  - "Reach out to someone you trust" opens the suggested-message sheet,
 *    whose Share/Copy buttons transport the text and nothing else: no
 *    recipient is picked for the patient, nothing is sent automatically, and
 *    the message carries no score and no health information;
 *  - closing the sheet lands back on the assessment result.
 */
import React, { useState } from 'react';
import { Clipboard, Share } from 'react-native';
import { GentleReminderModal } from './GentleReminderModal';
import { en } from '../i18n/en';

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
  props: { onPress?: () => void | Promise<void>; children?: unknown; accessibilityLabel?: string };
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
 * Models the result screen: dismissing flips `visible` off for good, exactly
 * like the state in AssessmentResultScreen — the sheet can therefore never
 * bring the reminder back behind it.
 */
const Harness: React.FC<{
  visible: boolean;
  onDismiss: jest.Mock;
  onExploreConsultations: jest.Mock;
}> = ({ visible, onDismiss, onExploreConsultations }) => {
  const [open, setOpen] = useState(visible);
  return (
    <GentleReminderModal
      visible={open}
      onDismiss={() => {
        setOpen(false);
        onDismiss();
      }}
      onExploreConsultations={onExploreConsultations}
    />
  );
};

const copy = en.results.gentleReminder;

let onDismiss: jest.Mock;
let onExploreConsultations: jest.Mock;

const mount = async (visible = true): Promise<Renderer> => {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <Harness visible={visible} onDismiss={onDismiss} onExploreConsultations={onExploreConsultations} />,
    );
  });
  return renderer;
};

/** Opens the suggested-message sheet the way the trust action does. */
const openMessageSheet = async (renderer: Renderer): Promise<void> => {
  await press(renderer, copy.actions.trust.label);
};

beforeEach(() => {
  jest.clearAllMocks();
  onDismiss = jest.fn();
  onExploreConsultations = jest.fn();
});

afterEach(() => {
  // Share/Clipboard are spied per test: put the real implementations back so
  // one test's rejection can never leak into the next.
  jest.restoreAllMocks();
});

describe('A Gentle Reminder — copy', () => {
  it('shows the approved panel copy while it is up', async () => {
    const renderer = await mount();
    const text = renderedText(renderer);

    expect(text).toContain(copy.title);
    expect(text).toContain(copy.message);
    expect(text).toContain(copy.reminderLabel);
    expect(text).toContain(copy.reminderBody);
    expect(text).toContain(copy.actions.consult.label);
    expect(text).toContain(copy.actions.consult.sub);
    expect(text).toContain(copy.actions.trust.label);
    expect(text).toContain(copy.actions.trust.sub);
    expect(text).toContain(copy.actions.later);
  });

  it('renders nothing at all when it is not up', async () => {
    const renderer = await mount(false);
    expect(renderedText(renderer)).not.toContain(copy.title);
    expect(renderedText(renderer)).not.toContain(copy.actions.later);
  });

  it('uses no alarming or diagnostic language', async () => {
    const renderer = await mount();
    const text = renderedText(renderer).toLowerCase();

    for (const word of ['emergency', 'danger', 'disorder', 'diagnosed', 'immediately']) {
      expect(text).not.toContain(word);
    }
    // "diagnosis" appears only inside the approved disclaimer sentence.
    expect(copy.message).toContain("isn't a diagnosis");
  });

  it('keeps the suggested message free of scores and health details', () => {
    expect(copy.messageSheet.suggested).toBe(
      "Hey, I've been feeling a little overwhelmed lately. Would you have some time to talk? I think I could use someone to listen.",
    );
    expect(copy.messageSheet.suggested).not.toMatch(/\d/);
    expect(copy.messageSheet.suggested).not.toMatch(
      /score|stress|assessment|MindPulse|result|percentage/i,
    );
  });
});

describe('A Gentle Reminder — actions', () => {
  it('closes without taking any action on "Maybe later"', async () => {
    const renderer = await mount();
    await press(renderer, copy.actions.later);

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onExploreConsultations).not.toHaveBeenCalled();
    expect(renderedText(renderer)).not.toContain(copy.title);
  });

  it('hands the consultation action back to the existing booking flow', async () => {
    const renderer = await mount();
    await press(renderer, copy.actions.consult.label);

    // The reminder closes itself and the caller routes — this component never
    // creates an appointment, claims one exists, or navigates on its own.
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onExploreConsultations).toHaveBeenCalledTimes(1);
    expect(renderedText(renderer)).not.toContain(copy.title);
  });

  it('opens the suggested-message sheet from the trust action', async () => {
    const renderer = await mount();
    await openMessageSheet(renderer);

    expect(onDismiss).toHaveBeenCalledTimes(1);
    const text = renderedText(renderer);
    expect(text).toContain(copy.messageSheet.title);
    expect(text).toContain(copy.messageSheet.intro);
    expect(text).toContain(copy.messageSheet.suggested);
    // The reminder itself is gone: the sheet is what the patient reads now.
    expect(text).not.toContain(copy.title);
  });

  it('shares the message through the native sheet without sending anything', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.dismissedAction, activityType: '' });
    const renderer = await mount();
    await openMessageSheet(renderer);
    await press(renderer, copy.messageSheet.share);

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({ message: copy.messageSheet.suggested });
    // Nothing was sent on the patient's behalf and the sheet is still theirs
    // to close — no dismissal, no confirmation of delivery.
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(renderedText(renderer)).toContain(copy.messageSheet.close);
    expect(renderedText(renderer)).toContain(copy.messageSheet.suggested);
  });

  it('offers copy-to-clipboard as the no-share fallback', async () => {
    const setString = jest.spyOn(Clipboard, 'setString').mockImplementation(() => undefined);
    const renderer = await mount();
    await openMessageSheet(renderer);
    await press(renderer, copy.messageSheet.copy);

    expect(setString).toHaveBeenCalledTimes(1);
    expect(setString).toHaveBeenCalledWith(copy.messageSheet.suggested);
    expect(renderedText(renderer)).toContain(copy.messageSheet.copied);
    // Copying alone never dismisses anything or contacts anyone.
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('stays on the sheet when sharing is unavailable', async () => {
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('no share target'));
    const renderer = await mount();
    await openMessageSheet(renderer);
    await press(renderer, copy.messageSheet.share);

    const text = renderedText(renderer);
    expect(text).toContain(copy.messageSheet.shareError);
    expect(text).toContain(copy.messageSheet.copy); // still offered
  });

  it('returns to the assessment result when the sheet is closed', async () => {
    const renderer = await mount();
    await openMessageSheet(renderer);
    await press(renderer, copy.messageSheet.close);

    const text = renderedText(renderer);
    expect(text).not.toContain(copy.messageSheet.title);
    expect(text).not.toContain(copy.messageSheet.suggested);
    expect(text).not.toContain(copy.title); // the reminder stays dismissed
    // Closing the sheet is not a second dismissal — the reminder was already
    // put away when the sheet opened.
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onExploreConsultations).not.toHaveBeenCalled();
  });
});
