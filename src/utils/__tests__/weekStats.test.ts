import { describe, expect, it } from 'vitest';
import type { Session, SessionProblem } from '../../types';
import { formatMinutes, weekDays, weekStart, weekStats } from '../weekStats';

// Wednesday 2026-01-14 12:00 local; week is Mon Jan 12 – Sun Jan 18.
const NOW = new Date(2026, 0, 14, 12, 0);

const problem = (p: Partial<SessionProblem> = {}): SessionProblem => ({
  id: 'p',
  name: 'p',
  frenchGrade: '',
  colorGrade: '',
  attempts: [],
  sessionId: 's',
  createdAt: '',
  ...p,
});

const session = (start: Date, p: Partial<Session> = {}): Session => ({
  id: String(start.getTime()),
  startTime: start.toISOString(),
  preSessionData: { goals: [], additionalNotes: '' },
  problems: [],
  ...p,
});

const ended = (start: Date, minutes: number, p: Partial<Session> = {}) =>
  session(start, {
    endTime: new Date(start.getTime() + minutes * 60000).toISOString(),
    duration: minutes,
    ...p,
  });

const dayMinutes = (stats: { days: { minutes: number }[] }, i: number) => stats.days[i]?.minutes;

const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 10, 0);

describe('week boundaries', () => {
  it('week starts Monday 00:00 local', () => {
    const s = weekStart(NOW);
    expect(s).toEqual(new Date(2026, 0, 12, 0, 0));
    expect(s.getDay()).toBe(1);
  });

  it('Sunday belongs to the week that began the previous Monday', () => {
    const sunday = new Date(2026, 0, 18, 23, 30);
    expect(weekStart(sunday)).toEqual(new Date(2026, 0, 12));
    const monday = new Date(2026, 0, 19, 0, 0);
    expect(weekStart(monday)).toEqual(new Date(2026, 0, 19));
  });

  it('a session past midnight counts on its start day', () => {
    const start = new Date(2026, 0, 13, 23, 0);
    const stats = weekStats([ended(start, 120)], NOW);
    expect(dayMinutes(stats, 1)).toBe(120);
    expect(dayMinutes(stats, 2)).toBe(0);
  });

  it('DST week has 7 days', () => {
    // EU clocks change on the last Sunday of March (2026-03-29).
    const now = new Date(2026, 2, 25, 12, 0);
    const days = weekDays(weekStart(now));
    expect(days).toHaveLength(7);
    expect(days.map((d) => d.getDate())).toEqual([23, 24, 25, 26, 27, 28, 29]);
    expect(days.every((d) => d.getHours() === 0)).toBe(true);
    const stats = weekStats([], now);
    expect(stats.days.map((d) => d.date.getDate())).toEqual([23, 24, 25, 26, 27, 28, 29]);
  });
});

describe('minutes', () => {
  it('uses duration when present', () => {
    const start = new Date(2026, 0, 12, 10, 0);
    const s = ended(start, 60, { duration: 45 });
    expect(dayMinutes(weekStats([s], NOW), 0)).toBe(45);
  });

  it('falls back to start/end', () => {
    const start = new Date(2026, 0, 12, 10, 0);
    const s = ended(start, 50);
    delete s.duration;
    expect(dayMinutes(weekStats([s], NOW), 0)).toBe(50);
  });

  it('active session counts up to now', () => {
    const start = new Date(2026, 0, 14, 11, 0);
    const s = session(start, { endTime: null });
    expect(dayMinutes(weekStats([s], NOW), 2)).toBe(60);
  });

  it('two sessions on one day add up', () => {
    const a = ended(new Date(2026, 0, 12, 8, 0), 30);
    const b = ended(new Date(2026, 0, 12, 18, 0), 40);
    expect(dayMinutes(weekStats([a, b], NOW), 0)).toBe(70);
  });

  it('ignores bad and future values', () => {
    const start = new Date(2026, 0, 12, 10, 0);
    const negative = ended(start, 10, { duration: -5 });
    // negative duration falls back to end - start
    expect(dayMinutes(weekStats([negative], NOW), 0)).toBe(10);
    const backwards = session(start, {
      endTime: new Date(2026, 0, 12, 9, 0).toISOString(),
    });
    const invalid = session(start, { endTime: 'nope' });
    expect(dayMinutes(weekStats([backwards, invalid], NOW), 0)).toBe(0);
    const badStart = session(start, { startTime: 'nope', duration: 30 });
    const future = ended(new Date(2026, 0, 15, 10, 0), 30);
    const stats = weekStats([badStart, future], NOW);
    expect(stats.sessions).toBe(0);
    expect(stats.days.every((d) => d.minutes === 0)).toBe(true);
  });
});

describe('totals', () => {
  it('counts sessions including the active one', () => {
    const a = ended(new Date(2026, 0, 12, 10, 0), 30);
    const b = session(new Date(2026, 0, 14, 11, 0), { endTime: null });
    const lastWeek = ended(new Date(2026, 0, 8, 10, 0), 30);
    expect(weekStats([a, b, lastWeek], NOW).sessions).toBe(2);
  });

  it('sends include flashes', () => {
    const s = ended(new Date(2026, 0, 12, 10, 0), 30, {
      problems: [
        problem({ send: true }),
        problem({ flash: true }),
        problem({ flash: true, send: true }),
        problem({}),
      ],
    });
    const stats = weekStats([s], NOW);
    expect(stats.sends).toBe(3);
    expect(stats.flashes).toBe(2);
  });

  it('hardest send prefers French', () => {
    const s = ended(new Date(2026, 0, 12, 10, 0), 30, {
      problems: [
        problem({ send: true, frenchGrade: '6a', colorGrade: 'Vaikea' }),
        problem({ flash: true, frenchGrade: '6b+' }),
        problem({ frenchGrade: '8a' }),
        problem({ send: true, frenchGrade: 'bogus' }),
      ],
    });
    expect(weekStats([s], NOW).hardest).toEqual({
      grade: '6b+',
      scale: 'french',
    });
  });

  it('falls back to colour grade', () => {
    const s = ended(new Date(2026, 0, 12, 10, 0), 30, {
      problems: [
        problem({ send: true, colorGrade: 'Helppo' }),
        problem({ send: true, colorGrade: 'Napakka' }),
        problem({ send: true, colorGrade: 'unknown' }),
      ],
    });
    expect(weekStats([s], NOW).hardest).toEqual({
      grade: 'Napakka',
      scale: 'colour',
    });
  });

  it('no sends gives null', () => {
    const s = ended(new Date(2026, 0, 12, 10, 0), 30, {
      problems: [problem({ frenchGrade: '6a' })],
    });
    expect(weekStats([s], NOW).hardest).toBeNull();
    expect(weekStats([], NOW).hardest).toBeNull();
  });
});

describe('usual range', () => {
  const start = weekStart(NOW);
  const inWeeksAgo = (k: number, n: number): Session[] =>
    Array.from({ length: n }, (_, i) =>
      ended(addDays(start, -7 * k + i), 30, {
        problems: [problem({ send: true })],
      }),
    );

  it('no usual with fewer than 4 past weeks', () => {
    const sessions = [...inWeeksAgo(1, 2), ...inWeeksAgo(2, 2), ...inWeeksAgo(3, 2)];
    const stats = weekStats(sessions, NOW);
    expect(stats.usualSessions).toBeNull();
    expect(stats.usualSends).toBeNull();
  });

  it('usual is the middle range', () => {
    // Oldest to most recent: 0, 2, 3, 3, 4, 5 sessions (6 weeks).
    const counts = [5, 4, 3, 3, 2, 0]; // k = 1..6
    const sessions = counts.flatMap((n, i) => inWeeksAgo(i + 1, n));
    // make the oldest week non-empty so it is the earliest counted: use 6 weeks
    sessions.push(...inWeeksAgo(7, 1));
    // weeks k=1..7 -> [5,4,3,3,2,0,1] sorted [0,1,2,3,3,4,5]
    const stats = weekStats(sessions, NOW);
    expect(stats.usualSessions).toEqual({ low: 1, high: 4 });
    expect(stats.usualSends).toEqual({ low: 1, high: 4 });
  });

  it('nearest-rank gives 2-4 for [0, 2, 3, 3, 4, 5]', () => {
    // k=1..6 -> [5, 4, 3, 3, 0, 2]; sorted [0,2,3,3,4,5] -> 2..4
    const counts = [5, 4, 3, 3, 0, 2];
    const sessions = counts.flatMap((n, i) => inWeeksAgo(i + 1, n));
    expect(weekStats(sessions, NOW).usualSessions).toEqual({
      low: 2,
      high: 4,
    });
  });

  it('weeks before the first session are skipped', () => {
    // Only the last 4 weeks have sessions; the 4 earlier empty ones don't count.
    const sessions = [1, 2, 3, 4].flatMap((k) => inWeeksAgo(k, 2));
    expect(weekStats(sessions, NOW).usualSessions).toEqual({
      low: 2,
      high: 2,
    });
    // Only 3 weeks of history: no usual.
    const short = [1, 2, 3].flatMap((k) => inWeeksAgo(k, 2));
    expect(weekStats(short, NOW).usualSessions).toBeNull();
  });

  it('a gap of 8+ weeks starts fresh', () => {
    const old = [9, 10, 11, 12].flatMap((k) => inWeeksAgo(k, 3));
    expect(weekStats(old, NOW).usualSessions).toBeNull();
    const withRecent = [...old, ...inWeeksAgo(1, 2)];
    expect(weekStats(withRecent, NOW).usualSessions).toBeNull();
  });
});

describe('formatMinutes', () => {
  it('formats minutes', () => {
    expect(formatMinutes(0)).toBe('0m');
    expect(formatMinutes(45)).toBe('45m');
    expect(formatMinutes(60)).toBe('1h');
    expect(formatMinutes(100)).toBe('1h 40m');
  });
});
