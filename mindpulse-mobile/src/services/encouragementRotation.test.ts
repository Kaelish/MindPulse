/**
 * Rotating encouragement picks for "A Gentle Reminder".
 *
 * The contract the result screen relies on:
 *  - deterministic: the same seed + timestamp always resolves to the same
 *    index, so one assessment result never reshuffles its line;
 *  - in range: the index always addresses one of the eight i18n messages;
 *  - no immediate repeat: two consecutive picks are never the same line,
 *    which is what keeps the message fresh across runs;
 *  - local and stateless apart from the repeat guard — nothing persisted.
 */
import {
  ENCOURAGEMENT_COUNT,
  pickEncouragementIndex,
  resetEncouragementRotation,
} from './encouragementRotation';

beforeEach(() => {
  resetEncouragementRotation();
});

describe('pickEncouragementIndex', () => {
  it('always lands inside the message list', () => {
    for (let i = 0; i < 50; i += 1) {
      const index = pickEncouragementIndex(`run-${i}`, 1_700_000_000_000 + i);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(ENCOURAGEMENT_COUNT);
    }
  });

  it('is deterministic for the same result', () => {
    const first = pickEncouragementIndex('s70|h120|r450|fneutral', 1_700_000_000_000);
    // The repeat guard must not disturb an identical repeat of the *same*
    // pick request semantics: same seed → same base index.
    resetEncouragementRotation();
    const again = pickEncouragementIndex('s70|h120|r450|fneutral', 1_700_000_000_000);
    expect(again).toBe(first);
  });

  it('spreads different runs across different lines', () => {
    const picks = new Set<number>();
    for (let i = 0; i < 40; i += 1) {
      picks.add(pickEncouragementIndex(`run-${i}`, 1_700_000_000_000 + i * 1000));
    }
    // Eight lines and forty fresh runs: plenty of variety, never a single line.
    expect(picks.size).toBeGreaterThan(1);
  });

  it('never repeats the previous pick back to back', () => {
    let previous = pickEncouragementIndex('run-0', 1_700_000_000_000);
    for (let i = 1; i < 100; i += 1) {
      const next = pickEncouragementIndex(`run-${i}`, 1_700_000_000_000 + i);
      expect(next).not.toBe(previous);
      previous = next;
    }
  });

  it('honours a custom count (defensive against a shorter list)', () => {
    for (let i = 0; i < 20; i += 1) {
      const index = pickEncouragementIndex(`run-${i}`, 1_700_000_000_000, 3);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(3);
    }
  });

  it('resets its repeat guard on demand', () => {
    pickEncouragementIndex('run-a', 1);
    resetEncouragementRotation();
    // After a reset the very next pick is whatever the hash says — no guard.
    const index = pickEncouragementIndex('run-b', 2);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(index).toBeLessThan(ENCOURAGEMENT_COUNT);
  });
});
