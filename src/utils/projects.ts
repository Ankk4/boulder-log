import type { Project, SessionProblem } from '../types';

export const STATUS_ORDER: Project['status'][] = ['projecting', 'wishlist', 'sent', 'shelved'];

export interface ProjectStats {
  sessionCount: number;
  attempts: number;
  firstTried: string | null;
  lastTried: string | null;
  /** Sessions tried up to and including the one where it went; null if never sent. */
  sessionsToSend: number | null;
}

export function projectStats(project: Project, problems: SessionProblem[]): ProjectStats {
  const linked = problems
    .filter((p) => p.projectId === project.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const sessionIds: string[] = [];
  let sendIndex: number | null = null;
  let attempts = 0;
  for (const p of linked) {
    attempts += p.attempts.length;
    if (!sessionIds.includes(p.sessionId)) sessionIds.push(p.sessionId);
    if (sendIndex === null && (p.flash || p.send)) {
      sendIndex = sessionIds.indexOf(p.sessionId) + 1;
    }
  }

  return {
    sessionCount: sessionIds.length,
    attempts,
    firstTried: linked[0]?.createdAt ?? null,
    lastTried: linked[linked.length - 1]?.createdAt ?? null,
    sessionsToSend: sendIndex,
  };
}

function plural(n: number, word: string): string {
  return `${String(n)} ${word}${n === 1 ? '' : 's'}`;
}

export function formatProjectStats(stats: ProjectStats): string {
  const attempts = plural(stats.attempts, 'attempt');
  if (stats.sessionsToSend !== null) {
    return `Sent in ${plural(stats.sessionsToSend, 'session')} (${attempts})`;
  }
  return `${plural(stats.sessionCount, 'session')}, ${attempts}`;
}
