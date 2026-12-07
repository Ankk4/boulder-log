import type { StrengthTest } from '../types';

export const STRENGTH_LIMITS = {
  edgeMm: { min: 6, max: 40 },
  bodyweightKg: { min: 20, max: 200 },
  addedKg: { min: -100, max: 200 },
} as const;

type StrengthInput = Pick<StrengthTest, 'bodyweightKg' | 'addedKg'>;

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** (bodyweight + added) / bodyweight × 100, one decimal. Null for invalid input. */
export function percentBodyweight(test: StrengthInput): number | null {
  const { bodyweightKg, addedKg } = test;
  if (!(bodyweightKg > 0)) return null;
  const total = bodyweightKg + addedKg;
  if (!(total > 0)) return null;
  return round1((total / bodyweightKg) * 100);
}

/**
 * Change in %BW versus the latest older test with the same edge, grip and
 * hands. Null when there is no such test or either result is invalid.
 */
export function compareToPrevious(
  test: StrengthTest,
  olderTests: StrengthTest[],
): { delta: number; since: string } | null {
  let previous: StrengthTest | undefined;
  for (const other of olderTests) {
    if (
      other.id === test.id ||
      other.edgeMm !== test.edgeMm ||
      other.grip !== test.grip ||
      other.hands !== test.hands
    ) {
      continue;
    }
    if (!previous || other.testedAt > previous.testedAt) previous = other;
  }
  if (!previous) return null;
  const now = percentBodyweight(test);
  const before = percentBodyweight(previous);
  if (now === null || before === null) return null;
  return { delta: round1(now - before), since: previous.testedAt };
}
