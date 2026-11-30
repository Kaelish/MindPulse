/**
 * C4 — the optional hobbies/interests question must be fully localized.
 *
 * HealthSetupScreen renders this copy from `t.healthSetup.relax`, so a missing
 * key in any locale would surface as `undefined` (or raw English) on the
 * wizard. The ids are the persisted contract: every locale must carry exactly
 * the five activity ids services/stressReliefPreferences.ts can store — a
 * renamed key would silently hide a saved preference from the question.
 *
 * The English copy is also pinned here: the panel's UX revision requires a
 * natural profile question (no stress-relief questionnaire wording).
 */
import { en } from './en';
import { fil } from './fil';
import { ceb } from './ceb';
import type { Translations } from './types';
import { STRESS_RELIEF_PREFERENCE_IDS } from '../services/stressReliefPreferences';

const locales: [string, Translations][] = [
  ['en', en],
  ['fil', fil],
  ['ceb', ceb],
];

describe.each(locales)('%s hobbies/interests question', (_name, dict) => {
  const relax = dict.healthSetup.relax;

  it('has a non-empty title and supporting instruction', () => {
    expect(relax.title.trim()).not.toBe('');
    expect(relax.instruction.trim()).not.toBe('');
    expect(relax.optional.trim()).not.toBe('');
  });

  it('translates exactly the five storable activity ids', () => {
    expect(Object.keys(relax.options).sort()).toEqual([...STRESS_RELIEF_PREFERENCE_IDS].sort());
    for (const id of STRESS_RELIEF_PREFERENCE_IDS) {
      expect(relax.options[id].trim()).not.toBe('');
    }
  });

  it('translates one description per activity id', () => {
    expect(Object.keys(relax.descs).sort()).toEqual([...STRESS_RELIEF_PREFERENCE_IDS].sort());
    for (const id of STRESS_RELIEF_PREFERENCE_IDS) {
      expect(relax.descs[id].trim()).not.toBe('');
    }
  });
});

it('pins the English copy as a natural profile question, not a stress questionnaire', () => {
  expect(en.healthSetup.relax.title).toBe('What are some of your hobbies or interests?');
  expect(en.healthSetup.relax.instruction).toBe(
    'Select all that apply. Your interests help us personalize some of the suggestions you see in MindPulse.',
  );
  // The five display labels (mapping to the unchanged stored ids).
  expect(en.healthSetup.relax.options).toEqual({
    music: 'Music',
    exercise: 'Sports & Physical Activities',
    journal: 'Writing & Journaling',
    breathe: 'Mindfulness',
    pause: 'Screen-free Activities',
  });
  // No stress-relief questionnaire wording anywhere in the question block.
  const block = JSON.stringify(en.healthSetup.relax).toLowerCase();
  expect(block).not.toContain('stress');
  expect(block).not.toContain('relax');
});

it('does not ship the same English string for every locale', () => {
  // Cheap guard against a locale being filled in with copy-pasted English.
  expect(fil.healthSetup.relax.title).not.toBe(en.healthSetup.relax.title);
  expect(ceb.healthSetup.relax.title).not.toBe(en.healthSetup.relax.title);
  expect(fil.healthSetup.relax.options.music).not.toBe(en.healthSetup.relax.options.music);
  expect(ceb.healthSetup.relax.options.music).not.toBe(en.healthSetup.relax.options.music);
  expect(fil.healthSetup.relax.descs.music).not.toBe(en.healthSetup.relax.descs.music);
  expect(ceb.healthSetup.relax.descs.music).not.toBe(en.healthSetup.relax.descs.music);
});
