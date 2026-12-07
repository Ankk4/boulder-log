import type { Session } from '../types';
import { sessionLoad } from './load';
import { sessionMinutes, weekDays, weekStart as weekStartOf } from './weekStats';

export interface WeekSummary {
  sessions: number;
  minutes: number;
  problems: number;
  /** Flashes and sends, as one number. */
  sends: number;
  /** Sum of non-null session loads, or null when no session has one. */
  load: number | null;
}

/** Summary of ended sessions whose local start date falls in the week starting at `weekStart`. */
export const weekSummary = (sessions: Session[], weekStart: Date): WeekSummary => {
  const target = weekStartOf(weekStart).getTime();
  const summary: WeekSummary = { sessions: 0, minutes: 0, problems: 0, sends: 0, load: null };
  for (const session of sessions) {
    if (session.endTime == null) continue;
    const start = new Date(session.startTime);
    if (Number.isNaN(start.getTime())) continue;
    if (weekStartOf(start).getTime() !== target) continue;
    summary.sessions += 1;
    // Ended sessions never use `now`.
    summary.minutes += sessionMinutes(session, start);
    summary.problems += session.problems.length;
    summary.sends += session.problems.filter((p) => p.flash === true || p.send === true).length;
    const load = sessionLoad(session);
    if (load !== null) summary.load = (summary.load ?? 0) + load;
  }
  return summary;
};

/** ISO 8601 week number (1-53) of a local date, from the Thursday of its week. */
export const isoWeekNumber = (date: Date): number => {
  const thursday = weekDays(weekStartOf(date))[3] ?? date;
  const jan1 = new Date(thursday.getFullYear(), 0, 1);
  const dayOfYear = Math.round((thursday.getTime() - jan1.getTime()) / 86400000);
  return Math.floor(dayOfYear / 7) + 1;
};

/** Monday-first weeks covering the month (`month` is 0-based), each seven local midnights. */
export const monthGrid = (year: number, month: number): Date[][] => {
  let start = weekStartOf(new Date(year, month, 1));
  const weeks: Date[][] = [];
  for (;;) {
    const days = weekDays(start);
    weeks.push(days);
    const next = new Date(start);
    next.setDate(next.getDate() + 7);
    start = next;
    if (next.getFullYear() * 12 + next.getMonth() > year * 12 + month) break;
  }
  return weeks;
};
