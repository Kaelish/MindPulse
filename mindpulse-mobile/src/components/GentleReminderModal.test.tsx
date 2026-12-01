/**
 * A Gentle Reminder — the pop-up's own behaviour (the panel's copy, its four
 * actions, and the safety rules the copy has to obey).
 *
 *  - it renders only while it is up, and "Maybe later" dismisses it without
 *    doing anything else;
 *  - "Explore doctor consultations" only hands back to the caller — the
 *    existing booking flow lives in the screen that owns it, never here;
 *  - "Reach out to someone you trust" opens the message-template sheet:
 *    five templates are listed, one is chosen explicitly, and only then do
 *    Share/Copy transport that text — no recipient is picked for the patient,
 *    nothing is sent automatically, and no template carries a score or health
 *    information;
 *  - "More ways to find support" dismisses the reminder and hands back to the
 *    caller, which owns the support section;
 *  - the "A little reminder" box shows the rotating line the result screen
 *    picked (one of the eight approved messages), not a fixed body;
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
  onOpenSupport: jest.Mock;
  /** Which rotating line this result was handed by the screen. */
  encouragementIndex: number;
}> = ({ visible, onDismiss, onExploreConsultations, onOpenSupport, encouragementIndex }) => {
  const [open, setOpen] = useState(visible);
  return (
    <GentleReminderModal
      visible={open}
      onDismiss={() => {
        setOpen(false);
        onDismiss();
      }}
      onExploreConsultations={onExploreConsultations}
      onOpenSupport={onOpenSupport}
      encouragementIndex={encouragementIndex}
    />
  );
};

const copy = en.results.gentleReminder;
/** The line this fixture's result was given — any index in [0, 8) is valid. */
const ENCOURAGEMENT_INDEX = 3;
/** The first template every sheet-flow test picks. */
const FIRST = copy.messageSheet.templates[0];

let onDismiss: jest.Mock;
let onExploreConsultations: jest.Mock;
let onOpenSupport: jest.Mock;

const mount = async (visible = true): Promise<Renderer> => {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <Harness
        visible={visible}
        onDismiss={onDismiss}
        onExploreConsultations={onExploreConsultations}
        onOpenSupport={onOpenSupport}
        encouragementIndex={ENCOURAGEMENT_INDEX}
      />,
    );
  });
  return renderer;
};

/** Opens the message-template sheet the way the trust action does. */
const openMessageSheet = async (renderer: Renderer): Promise<void> => {
  await press(renderer, copy.actions.trust.label);
};

/** Opens the sheet and explicitly picks the first template (list → preview). */
const openPreview = async (renderer: Renderer): Promise<void> => {
  await openMessageSheet(renderer);
  await press(renderer, FIRST.label);
};

beforeEach(() => {
  jest.clearAllMocks();
  onDismiss = jest.fn();
  onExploreConsultations = jest.fn();
  onOpenSupport = jest.fn();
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
    expect(text).toContain(copy.actions.consult.label);
    expect(text).toContain(copy.actions.consult.sub);
    expect(text).toContain(copy.actions.trust.label);
    expect(text).toContain(copy.actions.trust.sub);
    expect(text).toContain(copy.actions.moreWays.label);
    expect(text).toContain(copy.actions.moreWays.sub);
    expect(text).toContain(copy.actions.later);
  });

  it('shows the rotating line the result screen picked', async () => {
    const renderer = await mount();
    const text = renderedText(renderer);

    expect(copy.encouragements).toHaveLength(8);
    expect(text).toContain(copy.encouragements[ENCOURAGEMENT_INDEX]);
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

  it('offers exactly the five approved templates, none carrying scores or health details', () => {
    expect(copy.messageSheet.templates.map((template) => template.text)).toEqual([
      "Hey! Are you free sometime? I've had a lot on my mind lately and would love to catch up.",
      "I've had a lot on my mind lately. Could you listen for a bit? I don't need you to fix anything.",
      'Would you like to spend some time together? I think having some company would help.',
      "I've been going through a difficult time and could use some support. Can we talk?",
      "I'm feeling a bit overwhelmed. Could you help me think through something?",
    ]);
    for (const template of copy.messageSheet.templates) {
      expect(template.label.trim()).not.toBe('');
      expect(template.desc.trim()).not.toBe('');
      expect(template.text).not.toMatch(/\d/);
      expect(template.text).not.toMatch(
        /score|stress|assessment|MindPulse|result|percentage/i,
      );
    }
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

  it('opens the template list from the trust action without sending anything', async () => {
    const share = jest.spyOn(Share, 'share');
    const renderer = await mount();
    await openMessageSheet(renderer);

    expect(onDismiss).toHaveBeenCalledTimes(1);
    const text = renderedText(renderer);
    expect(text).toContain(copy.messageSheet.title);
    expect(text).toContain(copy.messageSheet.intro);
    expect(text).toContain(copy.messageSheet.choosePrompt);
    // All five options are on screen, each with its own label and description.
    for (const template of copy.messageSheet.templates) {
      expect(text).toContain(template.label);
      expect(text).toContain(template.desc);
    }
    // Listing is not choosing: nothing has been shared, and no message body
    // is shown until the patient picks one.
    expect(share).not.toHaveBeenCalled();
    for (const template of copy.messageSheet.templates) {
      expect(text).not.toContain(template.text);
    }
    // The reminder itself is gone: the sheet is what the patient reads now.
    expect(text).not.toContain(copy.title);
  });

  it('shares the chosen template through the native sheet without sending anything', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.dismissedAction, activityType: '' });
    const renderer = await mount();
    await openPreview(renderer);

    // The preview shows exactly the chosen text before anything can go out.
    expect(renderedText(renderer)).toContain(FIRST.text);

    await press(renderer, copy.messageSheet.share);

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({ message: FIRST.text });
    // Nothing was sent on the patient's behalf and the sheet is still theirs
    // to close — no dismissal, no confirmation of delivery.
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(renderedText(renderer)).toContain(copy.messageSheet.close);
    expect(renderedText(renderer)).toContain(FIRST.text);
  });

  it('offers copy-to-clipboard as the no-share fallback', async () => {
    const setString = jest.spyOn(Clipboard, 'setString').mockImplementation(() => undefined);
    const renderer = await mount();
    await openPreview(renderer);
    await press(renderer, copy.messageSheet.copy);

    expect(setString).toHaveBeenCalledTimes(1);
    expect(setString).toHaveBeenCalledWith(FIRST.text);
    expect(renderedText(renderer)).toContain(copy.messageSheet.copied);
    // Copying alone never dismisses anything or contacts anyone.
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('stays on the preview when sharing is unavailable', async () => {
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('no share target'));
    const renderer = await mount();
    await openPreview(renderer);
    await press(renderer, copy.messageSheet.share);

    const text = renderedText(renderer);
    expect(text).toContain(copy.messageSheet.shareError);
    expect(text).toContain(copy.messageSheet.copy); // still offered
  });

  it('goes back to the list to pick a different message', async () => {
    const renderer = await mount();
    await openPreview(renderer);
    await press(renderer, copy.messageSheet.back);

    const text = renderedText(renderer);
    // Back on the list, not on the reminder and not out of the sheet.
    expect(text).toContain(copy.messageSheet.choosePrompt);
    expect(text).not.toContain(FIRST.text);
    expect(text).toContain(copy.messageSheet.title);
    expect(text).not.toContain(copy.title);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('returns to the assessment result when the sheet is closed', async () => {
    const renderer = await mount();
    await openPreview(renderer);
    await press(renderer, copy.messageSheet.close);

    const text = renderedText(renderer);
    expect(text).not.toContain(copy.messageSheet.title);
    expect(text).not.toContain(FIRST.text);
    expect(text).not.toContain(copy.title); // the reminder stays dismissed
    // Closing the sheet is not a second dismissal — the reminder was already
    // put away when the sheet opened.
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onExploreConsultations).not.toHaveBeenCalled();
  });

  it('hands the support action back to the section that owns it', async () => {
    const renderer = await mount();
    await press(renderer, copy.actions.moreWays.label);

    // Same dismiss-first contract as the consultation action: the reminder is
    // never left sitting behind the section it opened, and this component
    // performs no navigation of its own.
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onOpenSupport).toHaveBeenCalledTimes(1);
    expect(onExploreConsultations).not.toHaveBeenCalled();
    expect(renderedText(renderer)).not.toContain(copy.title);
  });
});
