import { describe, expect, it } from 'vitest';
import type { StrengthTest } from '../../types';
import { compareToPrevious, percentBodyweight, STRENGTH_LIMITS } from '../strength';

describe('STRENGTH_LIMITS', () => {
  it('has the documented ranges', () => {
    expect(STRENGTH_LIMITS.edgeMm).toEqual({ min: 6, max: 40 });
    expect(STRENGTH_LIMITS.bodyweightKg).toEqual({ min: 20, max: 200 });
    expect(STRENGTH_LIMITS.addedKg).toEqual({ min: -100, max: 200 });
  });
});

const make = (over: Partial<StrengthTest> = {}): StrengthTest => ({
  id: 'a',
  testedAt: '2026-01-01T10:00:00.000Z',
  protocol: 'max-hang-5s',
  edgeMm: 20,
  grip: 'half-crimp',
  bodyweightKg: 70,
  addedKg: 0,
  hands: 'two',
  ...over,
});

describe('percentBodyweight', () => {
  it('computes percent bodyweight', () => {
    expect(percentBodyweight({ bodyweightKg: 70, addedKg: 5 })).toBe(107.1);
    expect(percentBodyweight({ bodyweightKg: 80, addedKg: 0 })).toBe(100);
  });

  it('handles assisted load', () => {
    expect(percentBodyweight({ bodyweightKg: 70, addedKg: -10 })).toBe(85.7);
  });

  it('null for invalid bodyweight', () => {
    expect(percentBodyweight({ bodyweightKg: 0, addedKg: 5 })).toBeNull();
    expect(percentBodyweight({ bodyweightKg: -70, addedKg: 5 })).toBeNull();
  });

  it('null for zero or negative total load', () => {
    expect(percentBodyweight({ bodyweightKg: 70, addedKg: -70 })).toBeNull();
    expect(percentBodyweight({ bodyweightKg: 70, addedKg: -80 })).toBeNull();
  });
});

describe('compareToPrevious', () => {
  it('returns delta and date for same edge, grip and hands', () => {
    const older = make({
      id: 'b',
      testedAt: '2025-11-03T10:00:00.000Z',
      addedKg: 5,
    });
    const test = make({ addedKg: 8 });
    expect(compareToPrevious(test, [older])).toEqual({
      delta: 4.3,
      since: '2025-11-03T10:00:00.000Z',
    });
  });

  it('uses the latest matching older test', () => {
    const oldest = make({ id: 'b', testedAt: '2025-01-01T00:00:00.000Z' });
    const newer = make({
      id: 'c',
      testedAt: '2025-12-01T00:00:00.000Z',
      addedKg: 7,
    });
    const result = compareToPrevious(make({ addedKg: 7 }), [oldest, newer]);
    expect(result).toEqual({ delta: 0, since: '2025-12-01T00:00:00.000Z' });
  });

  it('returns null for a different edge, grip or hands', () => {
    const test = make();
    expect(compareToPrevious(test, [make({ id: 'b', edgeMm: 15 })])).toBeNull();
    expect(compareToPrevious(test, [make({ id: 'b', grip: 'open' })])).toBeNull();
    expect(compareToPrevious(test, [make({ id: 'b', hands: 'one-left' })])).toBeNull();
  });

  it('returns null with no older tests or an invalid result', () => {
    expect(compareToPrevious(make(), [])).toBeNull();
    expect(compareToPrevious(make({ addedKg: -70 }), [make({ id: 'b' })])).toBeNull();
  });
});
