import { describe, expect, it } from 'vitest';
import type { Session } from '../../types';
import { formatLoad, loadOf, sessionLoad, weekComparison, weeklyLoads } from '../load';

const make = (
  start: Date,
  rpe: number | null | undefined,
  duration: number | undefined,
  ended = true,
): Session => ({
  id: start.toISOString() + String(rpe) + String(duration),
  startTime: start.toISOString(),
  endTime: ended ? new Date(start.getTime() + 3600_000).toISOString() : null,
  preSessionData: { goals: [], additionalNotes: '' },
  problems: [],
  duration,
  postSessionReview:
    rpe === undefined
      ? undefined
      : { rpe, energyAfter: null, accomplishments: [], workOn: [], achievedGoals: [] },
});

describe('sessionLoad', () => {
  it('multiplies rpe by minutes', () => {
    expect(sessionLoad(make(new Date(2026, 5, 1, 18), 6, 90))).toBe(540);
  });

  it('null without rpe', () => {
    expect(sessionLoad(make(new Date(2026, 5, 1, 18), null, 90))).toBeNull();
    expect(sessionLoad(make(new Date(2026, 5, 1, 18), undefined, 90))).toBeNull();
    expect(sessionLoad(make(new Date(2026, 5, 1, 18), 5, undefined))).toBeNull();
  });

  it('null for an active session', () => {
    expect(sessionLoad(make(new Date(2026, 5, 1, 18), 6, 90, false))).toBeNull();
  });

  it('rpe 0 gives load 0', () => {
    expect(sessionLoad(make(new Date(2026, 5, 1, 18), 0, 90))).toBe(0);
    expect(loadOf(0, 30)).toBe(0);
  });
});

describe('formatLoad', () => {
  it('shows the parts', () => {
    expect(formatLoad(540, 6, 90)).toBe('Load 540 (RPE 6 × 90 min)');
  });
});

describe('weeklyLoads', () => {
  it('groups by ISO week', () => {
    const weeks = weeklyLoads([
      make(new Date(2026, 5, 1, 10), 5, 60), // Mon
      make(new Date(2026, 5, 7, 22), 4, 60), // Sun, same week
      make(new Date(2026, 5, 8, 9), 3, 60), // next Mon
    ]);
    expect(weeks).toHaveLength(2);
    expect(weeks[0]).toMatchObject({ sessions: 2, load: 540 });
    expect(weeks[0]?.weekStart).toEqual(new Date(2026, 5, 1));
    expect(weeks[1]).toMatchObject({ sessions: 1, load: 180 });
  });

  it('spans a year boundary', () => {
    const weeks = weeklyLoads([
      make(new Date(2026, 11, 28, 18), 5, 60),
      make(new Date(2027, 0, 3, 18), 5, 60),
    ]);
    expect(weeks).toHaveLength(1);
    expect(weeks[0]).toMatchObject({ sessions: 2, load: 600 });
    expect(weeks[0]?.weekStart).toEqual(new Date(2026, 11, 28));
  });

  it('skips null loads in the sum', () => {
    const weeks = weeklyLoads([
      make(new Date(2026, 5, 1, 10), 5, 60),
      make(new Date(2026, 5, 2, 10), null, 60),
      make(new Date(2026, 5, 3, 10), 5, 60, false),
    ]);
    expect(weeks).toEqual([{ weekStart: new Date(2026, 5, 1), sessions: 2, load: 300 }]);
  });
});

describe('weekComparison', () => {
  const now = new Date(2026, 5, 17, 12); // Wed, week of Jun 15
  const week = (mondayDay: number, rpe: number) => make(new Date(2026, 5, mondayDay, 10), rpe, 60);

  it('is null before 3 complete weeks', () => {
    expect(weekComparison([week(1, 5), week(8, 5), week(15, 5)], now)).toBeNull();
  });

  it('compares this and last week after 3 complete weeks', () => {
    const result = weekComparison(
      [
        make(new Date(2026, 4, 18, 10), 5, 60),
        make(new Date(2026, 4, 25, 10), 5, 60),
        make(new Date(2026, 5, 8, 10), 5, 100),
        make(new Date(2026, 5, 15, 10), 6, 100),
      ],
      now,
    );
    expect(result).toEqual({ thisWeek: 600, lastWeek: 500, percent: 20 });
  });

  it('percent is null when last week has no load', () => {
    const result = weekComparison(
      [
        make(new Date(2026, 4, 18, 10), 5, 60),
        make(new Date(2026, 4, 25, 10), 5, 60),
        make(new Date(2026, 5, 1, 10), 5, 60),
        make(new Date(2026, 5, 15, 10), 6, 100),
      ],
      now,
    );
    expect(result).toEqual({ thisWeek: 600, lastWeek: 0, percent: null });
  });
});
