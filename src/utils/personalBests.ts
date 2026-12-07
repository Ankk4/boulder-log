import type { SessionProblem } from '../types';
import { colorGrades, frenchGrades } from './grades';

type Best = { grade: string; date: string; sessionId: string };
export type Bests = {
  french: { flash?: Best; send?: Best };
  colour: { flash?: Best; send?: Best };
};
export type NewBest = {
  scale: 'french' | 'colour';
  kind: 'flash' | 'send';
  grade: string;
};

const frenchOrder = frenchGrades;
const colourOrder = colorGrades.map((c) => c.name);

const rank = (order: string[], grade: string): number => (grade ? order.indexOf(grade) : -1);

const consider = (
  current: Best | undefined,
  order: string[],
  grade: string,
  p: SessionProblem,
): Best | undefined => {
  const r = rank(order, grade);
  if (r < 0) return current;
  if (!current) return { grade, date: p.createdAt, sessionId: p.sessionId };
  const cr = rank(order, current.grade);
  if (r > cr || (r === cr && p.createdAt < current.date)) {
    return { grade, date: p.createdAt, sessionId: p.sessionId };
  }
  return current;
};

export const personalBests = (problems: SessionProblem[]): Bests => {
  const bests: Bests = { french: {}, colour: {} };
  for (const p of problems) {
    if (!p.flash && !p.send) continue;
    const scales = [
      ['french', frenchOrder, p.frenchGrade],
      ['colour', colourOrder, p.colorGrade],
    ] as const;
    for (const [scale, order, grade] of scales) {
      bests[scale].send = consider(bests[scale].send, order, grade, p);
      if (p.flash) {
        bests[scale].flash = consider(bests[scale].flash, order, grade, p);
      }
    }
  }
  return bests;
};

export const newBests = (before: Bests, after: Bests): NewBest[] => {
  const result: NewBest[] = [];
  const scales = [
    ['french', frenchOrder],
    ['colour', colourOrder],
  ] as const;
  for (const [scale, order] of scales) {
    for (const kind of ['flash', 'send'] as const) {
      const b = before[scale][kind];
      const a = after[scale][kind];
      if (b && a && rank(order, a.grade) > rank(order, b.grade)) {
        result.push({ scale, kind, grade: a.grade });
      }
    }
  }
  return result;
};

export const formatNewBest = (item: NewBest): string => `New best: ${item.kind} ${item.grade}`;
