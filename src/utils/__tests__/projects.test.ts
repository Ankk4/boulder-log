import { describe, it, expect } from 'vitest';
import { formatProjectStats, projectStats, STATUS_ORDER } from '../projects';
import { AttemptType } from '../../types';
import type { Project, SessionProblem } from '../../types';

const project: Project = {
  id: 'pr1',
  name: 'Blue arete',
  frenchGrade: '6a',
  colorGrade: 'blue',
  status: 'projecting',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function problem(
  id: string,
  sessionId: string,
  createdAt: string,
  n: number,
  extra = {},
): SessionProblem {
  return {
    id,
    name: 'Blue arete',
    frenchGrade: '6a',
    colorGrade: 'blue',
    attempts: Array.from({ length: n }, (_, i) => ({
      id: `${id}-${String(i)}`,
      problemId: id,
      sessionId,
      timestamp: createdAt,
      type: AttemptType.ATTEMPT,
    })),
    sessionId,
    projectId: 'pr1',
    createdAt,
    ...extra,
  };
}

describe('projectStats', () => {
  it('counts sessions and attempts', () => {
    const stats = projectStats(project, [
      problem('a', 's2', '2026-02-02T00:00:00.000Z', 3),
      problem('b', 's1', '2026-02-01T00:00:00.000Z', 2),
      problem('c', 's1', '2026-02-01T01:00:00.000Z', 1),
      { ...problem('x', 's9', '2026-03-01T00:00:00.000Z', 9), projectId: 'other' },
    ]);
    expect(stats.sessionCount).toBe(2);
    expect(stats.attempts).toBe(6);
    expect(stats.firstTried).toBe('2026-02-01T00:00:00.000Z');
    expect(stats.lastTried).toBe('2026-02-02T00:00:00.000Z');
    expect(stats.sessionsToSend).toBeNull();
    expect(formatProjectStats(stats)).toBe('2 sessions, 6 attempts');
  });

  it('sessions to send includes the sending session', () => {
    const stats = projectStats(project, [
      problem('a', 's1', '2026-02-01T00:00:00.000Z', 2),
      problem('b', 's2', '2026-02-02T00:00:00.000Z', 3),
      problem('c', 's3', '2026-02-03T00:00:00.000Z', 1, { send: true }),
      problem('d', 's4', '2026-02-04T00:00:00.000Z', 1, { flash: true }),
    ]);
    expect(stats.sessionsToSend).toBe(3);
    expect(formatProjectStats(stats)).toBe('Sent in 3 sessions (7 attempts)');
  });

  it('zero for an untried project', () => {
    const stats = projectStats(project, []);
    expect(stats).toEqual({
      sessionCount: 0,
      attempts: 0,
      firstTried: null,
      lastTried: null,
      sessionsToSend: null,
    });
    expect(formatProjectStats(stats)).toBe('0 sessions, 0 attempts');
  });

  it('uses singular for one', () => {
    const stats = projectStats(project, [
      problem('a', 's1', '2026-02-01T00:00:00.000Z', 1, { send: true }),
    ]);
    expect(formatProjectStats(stats)).toBe('Sent in 1 session (1 attempt)');
  });
});

describe('STATUS_ORDER', () => {
  it('groups projecting first', () => {
    expect(STATUS_ORDER).toEqual(['projecting', 'wishlist', 'sent', 'shelved']);
  });
});
