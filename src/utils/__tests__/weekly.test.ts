import { describe, expect, it } from 'vitest';
import type { Session, SessionProblem } from '../../types';
import { isoWeekNumber, monthGrid, weekSummary } from '../weekly';

const problem = (flags: { flash?: boolean; send?: boolean }): SessionProblem => ({
  id: Math.random().toString(),
  name: 'p',
  frenchGrade: '6a',
  colorGrade: 'blue',
  attempts: [],
  sessionId: 's',
  createdAt: '2026-06-01T00:00:00.000Z',
  ...flags,
});

const make = (
  start: Date,
  opts: {
    minutes?: number;
    rpe?: number | null;
    ended?: boolean;
    problems?: SessionProblem[];
  } = {},
): Session => {
  const { minutes = 60, rpe, ended = true, problems = [] } = opts;
  return {
    id: start.toISOString(),
    startTime: start.toISOString(),
    endTime: ended ? new Date(start.getTime() + minutes * 60000).toISOString() : null,
    preSessionData: { goals: [], additionalNotes: '' },
    problems,
    duration: ended ? minutes : undefined,
    postSessionReview:
      rpe === undefined
        ? undefined
        : { rpe, energyAfter: null, accomplishments: [], workOn: [], achievedGoals: [] },
  };
};

describe('weekSummary', () => {
  const monday = new Date(2026, 5, 1);

  it('sums a week', () => {
    const sessions = [
      make(new Date(2026, 5, 1, 18), {
        minutes: 60,
        rpe: 5,
        problems: [problem({ flash: true }), problem({ send: true }), problem({})],
      }),
      make(new Date(2026, 5, 3, 18), { minutes: 30, rpe: 6, problems: [problem({ send: true })] }),
      make(new Date(2026, 5, 8, 18), { minutes: 90, rpe: 9, problems: [problem({})] }),
    ];
    expect(weekSummary(sessions, monday)).toEqual({
      sessions: 2,
      minutes: 90,
      problems: 4,
      sends: 3,
      load: 5 * 60 + 6 * 30,
    });
  });

  it('ignores the active session', () => {
    const sessions = [
      make(new Date(2026, 5, 2, 18), { ended: false, problems: [problem({ send: true })] }),
    ];
    expect(weekSummary(sessions, monday)).toEqual({
      sessions: 0,
      minutes: 0,
      problems: 0,
      sends: 0,
      load: null,
    });
  });

  it('spans a year boundary', () => {
    const start = new Date(2026, 11, 28);
    const sessions = [
      make(new Date(2026, 11, 29, 18), { minutes: 45, rpe: 4 }),
      make(new Date(2027, 0, 2, 10), { minutes: 15, rpe: 2 }),
      make(new Date(2027, 0, 4, 10), { minutes: 99, rpe: 9 }),
    ];
    const summary = weekSummary(sessions, start);
    expect(summary.sessions).toBe(2);
    expect(summary.minutes).toBe(60);
    expect(summary.load).toBe(4 * 45 + 2 * 15);
  });

  it('load is null without any load', () => {
    const sessions = [
      make(new Date(2026, 5, 1, 18)),
      make(new Date(2026, 5, 2, 18), { rpe: null }),
    ];
    const summary = weekSummary(sessions, monday);
    expect(summary.sessions).toBe(2);
    expect(summary.load).toBeNull();
  });

  it('skips sessions with an invalid start time', () => {
    const bad = { ...make(new Date(2026, 5, 1, 18)), startTime: 'nope' };
    expect(weekSummary([bad], monday).sessions).toBe(0);
  });
});

describe('isoWeekNumber', () => {
  it('is 53 for 2026-12-28', () => {
    expect(isoWeekNumber(new Date(2026, 11, 28))).toBe(53);
  });

  it('is 1 for 2027-01-04', () => {
    expect(isoWeekNumber(new Date(2027, 0, 4))).toBe(1);
  });

  it('puts early January in the previous year week', () => {
    expect(isoWeekNumber(new Date(2027, 0, 1))).toBe(53);
  });
});

describe('monthGrid', () => {
  it('covers the month Monday-first', () => {
    const grid = monthGrid(2026, 5); // June 2026, starts Monday
    expect(grid).toHaveLength(5);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid[0]?.[0]).toEqual(new Date(2026, 5, 1));
    expect(grid[4]?.[6]).toEqual(new Date(2026, 6, 5));
  });

  it('starts in the previous month when needed', () => {
    const grid = monthGrid(2026, 11); // December 2026, starts Tuesday
    expect(grid[0]?.[0]).toEqual(new Date(2026, 10, 30));
    expect(grid[grid.length - 1]?.[6]).toEqual(new Date(2027, 0, 3));
  });
});
