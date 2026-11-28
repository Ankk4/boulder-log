import type { SessionProblem } from '../types';

export function replaceProblem(
  problems: SessionProblem[],
  problem: SessionProblem,
): SessionProblem[] {
  return problems.map((p) => (p.id === problem.id ? problem : p));
}

export function removeProblem(problems: SessionProblem[], problemId: string): SessionProblem[] {
  return problems.filter((p) => p.id !== problemId);
}

export function insertProblem(
  problems: SessionProblem[],
  problem: SessionProblem,
  index: number,
): SessionProblem[] {
  const at = Math.max(0, Math.min(index, problems.length));
  return [...problems.slice(0, at), problem, ...problems.slice(at)];
}
