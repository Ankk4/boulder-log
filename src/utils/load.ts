import type { Session } from '../types';
import { weekStart } from './weekStats';

const MIN_COMPLETE_WEEKS = 3;

/** rpe × minutes, or null when either is missing. RPE 0 gives 0. */
export const loadOf = (
  rpe: number | null | undefined,
  minutes: number | undefined,
): number | null => {
  if (rpe == null || minutes == null) return null;
  if (!Number.isFinite(rpe) || !Number.isFinite(minutes)) return null;
  return rpe * minutes;
};

const isEnded = (session: Session): boolean => session.endTime != null;

export const sessionLoad = (session: Session): number | null => {
  if (!isEnded(session)) return null;
  return loadOf(session.postSessionReview?.rpe, session.duration);
};

export const formatLoad = (load: number, rpe: number, minutes: number): string =>
  `Load ${String(load)} (RPE ${String(rpe)} × ${String(minutes)} min)`;

const dayKey = (d: Date): string =>
  `${String(d.getFullYear())}-${String(d.getMonth())}-${String(d.getDate())}`;

export interface WeeklyLoad {
  weekStart: Date;
  sessions: number;
  load: number;
}

/** Ended sessions grouped by local ISO week (Monday start), oldest first. */
export const weeklyLoads = (sessions: Session[]): WeeklyLoad[] => {
  const weeks = new Map<string, WeeklyLoad>();
  for (const session of sessions) {
    if (!isEnded(session)) continue;
    const start = weekStart(new Date(session.startTime));
    if (Number.isNaN(start.getTime())) continue;
    const key = dayKey(start);
    let week = weeks.get(key);
    if (!week) {
      week = { weekStart: start, sessions: 0, load: 0 };
      weeks.set(key, week);
    }
    week.sessions += 1;
    week.load += sessionLoad(session) ?? 0;
  }
  return [...weeks.values()].sort((a, b) => a.weekStart.getTime() - b.weekStart.getTime());
};

export interface WeekComparison {
  thisWeek: number;
  lastWeek: number;
  percent: number | null;
}

/**
 * This week against last week. Null until at least 3 complete weeks (before
 * the current one) have a load.
 */
export const weekComparison = (sessions: Session[], now: Date): WeekComparison | null => {
  const current = weekStart(now);
  const currentKey = dayKey(current);
  const lastStart = new Date(current);
  lastStart.setDate(lastStart.getDate() - 7);
  const lastKey = dayKey(lastStart);

  const weeks = weeklyLoads(sessions);
  const complete = weeks.filter(
    (w) => dayKey(w.weekStart) !== currentKey && w.weekStart < current && w.load > 0,
  );
  if (complete.length < MIN_COMPLETE_WEEKS) return null;

  const thisWeek = weeks.find((w) => dayKey(w.weekStart) === currentKey)?.load ?? 0;
  const lastWeek = weeks.find((w) => dayKey(w.weekStart) === lastKey)?.load ?? 0;
  const percent = lastWeek === 0 ? null : Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
  return { thisWeek, lastWeek, percent };
};
