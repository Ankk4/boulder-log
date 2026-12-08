import type { Session } from '../types';
import { colorGrades, frenchGrades } from './grades';

type Range = { low: number; high: number };

export interface WeekStats {
  days: { date: Date; minutes: number }[];
  sessions: number;
  sends: number;
  flashes: number;
  hardest: { grade: string; scale: 'french' | 'colour' } | null;
  usualSessions: Range | null;
  usualSends: Range | null;
}

const PAST_WEEKS = 8;
const MIN_USUAL_WEEKS = 4;

/** Local Monday 00:00 of the week containing `now`. */
export const weekStart = (now: Date): Date => {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
};

/** Seven local midnights starting at `start`. */
export const weekDays = (start: Date): Date[] =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });

const addDays = (date: Date, days: number): Date => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

const validMs = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : null;
};

/** Minutes spent in a session; bad values count as 0. */
export const sessionMinutes = (session: Session, now: Date): number => {
  const startMs = validMs(session.startTime);
  if (startMs === null) return 0;
  let minutes: number;
  if (session.endTime === null || session.endTime === undefined) {
    minutes = (now.getTime() - startMs) / 60000;
  } else if (
    typeof session.duration === 'number' &&
    Number.isFinite(session.duration) &&
    session.duration >= 0
  ) {
    minutes = session.duration;
  } else {
    const endMs = validMs(session.endTime);
    minutes = endMs === null ? 0 : (endMs - startMs) / 60000;
  }
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
};

const isSend = (p: { send?: boolean; flash?: boolean }): boolean =>
  p.send === true || p.flash === true;

const sendCount = (sessions: Session[]): number =>
  sessions.reduce((n, s) => n + s.problems.filter(isSend).length, 0);

const percentile = (sorted: number[], p: number): number =>
  sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? 0;

const usualRange = (values: number[]): Range => {
  const sorted = [...values].sort((a, b) => a - b);
  return { low: percentile(sorted, 0.25), high: percentile(sorted, 0.75) };
};

const hardestSend = (sessions: Session[]): { grade: string; scale: 'french' | 'colour' } | null => {
  const sent = sessions.flatMap((s) => s.problems.filter(isSend));
  let bestFrench = -1;
  let bestColour = -1;
  for (const p of sent) {
    bestFrench = Math.max(bestFrench, frenchGrades.indexOf(p.frenchGrade));
    bestColour = Math.max(
      bestColour,
      colorGrades.findIndex((c) => c.name === p.colorGrade),
    );
  }
  const french = frenchGrades[bestFrench];
  if (french !== undefined) return { grade: french, scale: 'french' };
  const colour = colorGrades[bestColour];
  if (colour !== undefined) return { grade: colour.name, scale: 'colour' };
  return null;
};

export const weekStats = (sessions: Session[], now: Date): WeekStats => {
  const start = weekStart(now);
  const nextStart = addDays(start, 7);
  const nowMs = now.getTime();

  const inRange = (from: Date, to: Date): Session[] =>
    sessions.filter((s) => {
      const ms = validMs(s.startTime);
      return ms !== null && ms <= nowMs && ms >= from.getTime() && ms < to.getTime();
    });

  const thisWeek = inRange(start, nextStart);
  const days = weekDays(start).map((date, i) => {
    const dayEnd = addDays(start, i + 1);
    const minutes = inRange(date, dayEnd).reduce((sum, s) => sum + sessionMinutes(s, now), 0);
    return { date, minutes };
  });

  // Past weeks, most recent first: index 0 is the week before this one.
  const past = Array.from({ length: PAST_WEEKS }, (_, k) => {
    const from = addDays(start, -7 * (k + 1));
    const to = addDays(start, -7 * k);
    return inRange(from, to);
  });
  let earliest = -1;
  past.forEach((w, k) => {
    if (w.length > 0) earliest = k;
  });
  const counted = earliest >= 0 ? past.slice(0, earliest + 1) : [];
  const usual = counted.length >= MIN_USUAL_WEEKS;

  return {
    days,
    sessions: thisWeek.length,
    sends: sendCount(thisWeek),
    flashes: thisWeek.reduce((n, s) => n + s.problems.filter((p) => p.flash === true).length, 0),
    hardest: hardestSend(thisWeek),
    usualSessions: usual ? usualRange(counted.map((w) => w.length)) : null,
    usualSends: usual ? usualRange(counted.map(sendCount)) : null,
  };
};

/** `45m`, `1h`, `1h 40m`; 0 is `0m`. */
export const formatMinutes = (minutes: number): string => {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${String(m)}m`;
  return m === 0 ? `${String(h)}h` : `${String(h)}h ${String(m)}m`;
};
