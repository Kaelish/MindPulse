/**
 * The verified resource directory is a *fact sheet*: every entry must carry
 * a source and a check date, and no contact detail may look invented.
 *
 * These guards exist because the alternative — a plausible-looking number
 * nobody verified — is worse than showing no number at all. Localized
 * descriptions live in the i18n dictionaries, so this file also proves that
 * every resource id has copy in every locale (and no locale has copy for an
 * id that no longer exists).
 */
import {
  groupSupportResources,
  SUPPORT_CATEGORY_ORDER,
  SUPPORT_RESOURCES,
  SupportResourceCategory,
} from './supportResources';
import { en } from '../i18n/en';
import { fil } from '../i18n/fil';
import { ceb } from '../i18n/ceb';

const locales: [string, Record<string, unknown>][] = [
  ['en', en.results.gentleReminder.support.directory.resources as unknown as Record<string, unknown>],
  ['fil', fil.results.gentleReminder.support.directory.resources as unknown as Record<string, unknown>],
  ['ceb', ceb.results.gentleReminder.support.directory.resources as unknown as Record<string, unknown>],
];

const ids = SUPPORT_RESOURCES.map((resource) => resource.id);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Phone-ish: digits, spaces, dashes, parentheses, optional "to NN" range. */
const PHONE_LIKE = /^\(?\+?\d[\d\s()\-]*(\s+to\s+\d+)?$/;

describe('support resources — fact sheet', () => {
  it('has unique ids that all belong to a known category', () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const resource of SUPPORT_RESOURCES) {
      expect(SUPPORT_CATEGORY_ORDER).toContain(resource.category);
    }
  });

  it('shows the emergency group last and clearly separated', () => {
    expect(SUPPORT_CATEGORY_ORDER[SUPPORT_CATEGORY_ORDER.length - 1]).toBe('emergency');
    const emergency = SUPPORT_RESOURCES.filter((r) => r.category === 'emergency');
    // Exactly one urgent entry, and it is the national emergency number.
    expect(emergency).toHaveLength(1);
    expect(emergency[0].id).toBe('emergency911');
    expect(emergency[0].contacts).toEqual([{ kind: 'call', value: '911' }]);
  });

  it('stamps every entry with a source and a real check date', () => {
    for (const resource of SUPPORT_RESOURCES) {
      expect(resource.verifiedOn).toMatch(ISO_DATE);
      expect(resource.verifiedOn <= '2026-12-01').toBe(true); // never "checked in the future"
      // The app's own entry is the product itself; everything else links out.
      if (resource.id !== 'mindpulse') {
        expect(resource.sourceUrl).toMatch(/^https:\/\//);
      }
    }
  });

  it('only carries plausible, non-fabricated contact values', () => {
    for (const resource of SUPPORT_RESOURCES) {
      for (const contact of resource.contacts) {
        if (contact.kind === 'app') continue;
        expect(contact.value.trim()).not.toBe('');
        if (contact.kind === 'website') {
          expect(contact.value).toMatch(/^https:\/\//);
        } else {
          // A dialable/textable number — nothing with words or email shapes.
          expect(contact.value).toMatch(PHONE_LIKE);
          expect(contact.value).not.toContain('@');
        }
      }
    }
  });

  it('keeps the retired Tawag Paglaum number out of the directory', () => {
    // 0926-626-4236 was permanently retired by the program; listing it would
    // send a patient to a dead line.
    const numbers = SUPPORT_RESOURCES.flatMap((r) =>
      r.contacts.map((c) => ('value' in c ? c.value : '')),
    );
    expect(numbers).not.toContain('0926-626-4236');
  });

  it('offers a general category without contacts where none were verified', () => {
    const rhu = SUPPORT_RESOURCES.find((r) => r.id === 'rhu');
    expect(rhu).toBeDefined();
    // Community health centers: described, sourced, but no invented numbers.
    expect(rhu!.contacts).toHaveLength(0);
    expect(rhu!.sourceUrl).toMatch(/^https:\/\//);
  });

  it('groups every resource exactly once, in display order', () => {
    const groups = groupSupportResources();
    expect(groups.map((g) => g.category)).toEqual(SUPPORT_CATEGORY_ORDER);
    expect(groups.flatMap((g) => g.resources)).toHaveLength(SUPPORT_RESOURCES.length);
    expect(new Set(groups.flatMap((g) => g.resources.map((r) => r.id))).size).toBe(
      SUPPORT_RESOURCES.length,
    );
  });
});

describe.each(locales)('%s directory copy', (_locale, resources) => {
  it('has a description for exactly the resources in the data file', () => {
    expect(Object.keys(resources).sort()).toEqual([...ids].sort());
  });

  it('has a non-empty description for every resource', () => {
    for (const id of ids) {
      const entry = resources[id] as { desc?: unknown };
      expect(typeof entry?.desc).toBe('string');
      expect((entry?.desc as string).trim()).not.toBe('');
    }
  });
});

describe('category copy', () => {
  it('labels all five sections in every locale', () => {
    for (const dict of [en, fil, ceb]) {
      const sections = dict.results.gentleReminder.support.directory.sections;
      expect(Object.keys(sections).sort()).toEqual(
        [...SUPPORT_CATEGORY_ORDER].sort() as SupportResourceCategory[],
      );
      for (const key of SUPPORT_CATEGORY_ORDER) {
        expect(sections[key].label.trim()).not.toBe('');
        expect(sections[key].sub.trim()).not.toBe('');
      }
    }
  });

  it('says in every locale that a High result is not an emergency', () => {
    for (const dict of [en, fil, ceb]) {
      const copy = dict.results.gentleReminder.support.directory;
      expect(copy.notEmergency.trim()).not.toBe('');
      expect(copy.verifiedFmt).toContain('{date}');
    }
  });
});
