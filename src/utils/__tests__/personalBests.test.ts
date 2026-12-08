import { describe, expect, it } from 'vitest';
import type { SessionProblem } from '../../types';
import { formatNewBest, newBests, personalBests } from '../personalBests';

const prob = (o: Partial<SessionProblem>): SessionProblem => ({
  id: 'p',
  name: 'n',
  frenchGrade: '',
  colorGrade: '',
  attempts: [],
  sessionId: 's1',
  createdAt: '2025-01-01T10:00:00.000Z',
  ...o,
});

describe('personalBests', () => {
  it('hardest flash and send per scale', () => {
    const b = personalBests([
      prob({ frenchGrade: '6a', colorGrade: 'Helppo', flash: true }),
      prob({ frenchGrade: '6c', colorGrade: 'Napakka', send: true, sessionId: 's2' }),
      prob({ frenchGrade: '6b', colorGrade: 'Leppoisa', flash: true, sessionId: 's3' }),
    ]);
    expect(b.french.flash).toMatchObject({ grade: '6b', sessionId: 's3' });
    expect(b.french.send).toMatchObject({ grade: '6c', sessionId: 's2' });
    expect(b.colour.flash).toMatchObject({ grade: 'Leppoisa' });
    expect(b.colour.send).toMatchObject({ grade: 'Napakka' });
  });

  it('a flash counts as a send', () => {
    const b = personalBests([prob({ frenchGrade: '7a', flash: true })]);
    expect(b.french.send?.grade).toBe('7a');
    expect(b.french.flash?.grade).toBe('7a');
  });

  it('ignores unknown grades', () => {
    const b = personalBests([
      prob({ frenchGrade: '9z', colorGrade: 'Nope', send: true }),
      prob({ frenchGrade: '', send: true }),
    ]);
    expect(b).toEqual({ french: {}, colour: {} });
  });

  it('empty without completed problems', () => {
    expect(personalBests([])).toEqual({ french: {}, colour: {} });
    expect(personalBests([prob({ frenchGrade: '6a' })])).toEqual({
      french: {},
      colour: {},
    });
  });

  it('ties keep the first date', () => {
    const early = prob({
      frenchGrade: '6b',
      send: true,
      createdAt: '2025-01-01T10:00:00.000Z',
      sessionId: 'a',
    });
    const late = prob({
      frenchGrade: '6b',
      send: true,
      createdAt: '2025-02-01T10:00:00.000Z',
      sessionId: 'b',
    });
    expect(personalBests([late, early]).french.send?.sessionId).toBe('a');
    expect(personalBests([early, late]).french.send?.sessionId).toBe('a');
  });
});

describe('newBests', () => {
  it('lists only improved bests', () => {
    const before = personalBests([prob({ frenchGrade: '6b', colorGrade: 'Napakka', flash: true })]);
    const after = personalBests([
      prob({ frenchGrade: '6b', colorGrade: 'Napakka', flash: true }),
      prob({ frenchGrade: '6c', colorGrade: 'Napakka', flash: true }),
    ]);
    const list = newBests(before, after);
    expect(list).toEqual([
      { scale: 'french', kind: 'flash', grade: '6c' },
      { scale: 'french', kind: 'send', grade: '6c' },
    ]);
    expect(formatNewBest({ scale: 'french', kind: 'flash', grade: '6c' })).toBe(
      'New best: flash 6c',
    );
    expect(formatNewBest({ scale: 'colour', kind: 'send', grade: 'Blue' })).toBe(
      'New best: send Blue',
    );
  });

  it('none on the first session', () => {
    const after = personalBests([prob({ frenchGrade: '6c', flash: true })]);
    expect(newBests(personalBests([]), after)).toEqual([]);
  });

  it('no new best for a first-ever scale', () => {
    const before = personalBests([prob({ frenchGrade: '6a', send: true })]);
    const after = personalBests([
      prob({ frenchGrade: '6a', send: true }),
      prob({ colorGrade: 'Helppo', send: true }),
    ]);
    expect(newBests(before, after)).toEqual([]);
  });
});
