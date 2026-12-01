/**
 * Picks the encouraging line shown inside "A little reminder" on a freshly
 * completed High result.
 *
 * The eight texts live in the i18n dictionaries (localized at render time);
 * this module only picks an index. There is no reliable pre-save assessment
 * id to seed from, so the seed is a deterministic hash of the result state
 * plus the moment the reminder was decided — the same result never reshuffles
 * between re-renders, while different runs usually land on different lines.
 *
 * A module-level guard nudges the pick away from the previously shown index
 * so two consecutive reminders rarely repeat the same line. Nothing is
 * persisted and nothing is sent anywhere; this is a pure, local helper.
 */

/** Number of rotating messages — must match `encouragements` in the i18n files. */
export const ENCOURAGEMENT_COUNT = 8;

/**
 * The last index shown, used only to avoid an immediate repeat. Module scope
 * is fine: a device shows one reminder at a time, and the value dies with the
 * app session (no persistence, no cross-user leakage).
 */
let lastPickedIndex: number | null = null;

/** Resets the consecutive-repeat guard — tests use this; production never calls it. */
export function resetEncouragementRotation(): void {
  lastPickedIndex = null;
}

/**
 * FNV-1a style string hash. Small, dependency-free, and stable across runs,
 * which is all the determinism we need for a per-result pick.
 */
function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Force unsigned so the modulo below is always non-negative.
  return hash >>> 0;
}

/**
 * Picks the encouragement index for one assessment result.
 *
 * @param seed - Stable description of the result (score inputs + band) so the
 *   same result always resolves to the same index within a session.
 * @param decidedAt - Timestamp captured once when the reminder decision was
 *   made; part of the seed so brand-new runs diverge from older ones.
 * @param count - Message count (defaults to ENCOURAGEMENT_COUNT).
 * @returns An index in `[0, count)`.
 */
export function pickEncouragementIndex(
  seed: string,
  decidedAt: number,
  count: number = ENCOURAGEMENT_COUNT,
): number {
  const safeCount = Math.max(1, Math.floor(count));
  const raw = hashSeed(`${seed}::${decidedAt}`);
  let index = raw % safeCount;

  // Avoid an immediate repeat when there is somewhere else to go.
  if (safeCount > 1 && lastPickedIndex !== null && index === lastPickedIndex) {
    index = (index + 1 + (raw % (safeCount - 1))) % safeCount;
    if (index === lastPickedIndex) {
      index = (index + 1) % safeCount;
    }
  }

  lastPickedIndex = index;
  return index;
}
